begin;

-- Alta y baja exclusivamente desde SQL con una cuenta de confianza.
create table public.store_admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);
alter table public.store_admins enable row level security;
revoke all on public.store_admins from public, anon, authenticated;
grant select on public.store_admins to authenticated;
create policy own_membership on public.store_admins for select to authenticated
  using (user_id = (select auth.uid()));

alter table public.products
  add column stock_quantity integer check (stock_quantity >= 0),
  add column published boolean not null default true;
update public.products set published = in_stock;

create schema if not exists mathi_private;
revoke all on schema mathi_private from public, anon, authenticated;

create function mathi_private.product_availability() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.in_stock := new.published and (new.stock_quantity is null or new.stock_quantity > 0);
  new.updated_at := clock_timestamp();
  return new;
end $$;
create trigger product_availability before insert or update on public.products
  for each row execute function mathi_private.product_availability();

-- Las solicitudes públicas siempre empiezan pendientes. Solo el personal cambia estados.
revoke all on public.products, public.orders, public.inquiries from public, anon, authenticated;
grant select on public.products to anon, authenticated;
grant insert, update on public.products to authenticated;
grant insert (customer_name, customer_phone, device_model, notes, items, total_amount,
              has_quote_items, status) on public.orders to anon, authenticated;
grant insert (customer_name, device_model, message, source) on public.inquiries to anon, authenticated;
grant select on public.orders, public.inquiries to authenticated;
grant update (status) on public.orders to authenticated;

drop policy "Visitantes pueden crear pedidos" on public.orders;
create policy submit_order on public.orders for insert to anon, authenticated
  with check (status = 'pending_whatsapp' and total_amount >= 0
    and jsonb_typeof(items) = 'array' and jsonb_array_length(items) between 1 and 200);
create policy manage_products on public.products for all to authenticated
  using (exists(select 1 from public.store_admins))
  with check (exists(select 1 from public.store_admins));
create policy view_orders on public.orders for select to authenticated
  using (exists(select 1 from public.store_admins));
create policy manage_orders on public.orders for update to authenticated
  using (exists(select 1 from public.store_admins))
  with check (exists(select 1 from public.store_admins));
create policy view_inquiries on public.inquiries for select to authenticated
  using (exists(select 1 from public.store_admins));

-- Solo se reintegran las reservas creadas por esta versión.
create table mathi_private.reservations (
  order_id uuid references public.orders(id),
  product_id uuid references public.products(id),
  units integer not null check (units > 0),
  primary key (order_id, product_id)
);
create function mathi_private.transition_order() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  line jsonb;
  p public.products%rowtype;
  qty integer;
  mica boolean;
  subtotal numeric := 0;
  quoted boolean := false;
  reservation record;
begin
  if old.status = 'confirmed' and new.status in ('completed','cancelled') then
    if new.status = 'cancelled' then
      for reservation in select * from mathi_private.reservations
        where order_id = old.id order by product_id loop
        update public.products set stock_quantity = stock_quantity + reservation.units
          where id = reservation.product_id;
      end loop;
    end if;
    delete from mathi_private.reservations where order_id = old.id;
    return new;
  end if;
  if old.status = 'pending_whatsapp' and new.status = 'cancelled' then return new; end if;
  if old.status <> 'pending_whatsapp' or new.status <> 'confirmed' then
    raise exception 'Invalid transition';
  end if;
  if jsonb_typeof(old.items) <> 'array' or jsonb_array_length(old.items) not between 1 and 200 then
    raise exception 'Invalid items';
  end if;
  for line in select value from jsonb_array_elements(old.items) order by value->>'productId' loop
    select * into p from public.products where id = (line->>'productId')::uuid for update;
    if not found or not p.in_stock or p.stock_quantity is null or
       p.slug is distinct from line->>'slug' or p.name is distinct from line->>'name' or
       (line->>'quantity') !~ '^[1-9][0-9]?$' or line->>'quantity' is null then
      raise exception 'Invalid or unavailable product';
    end if;
    qty := (line->>'quantity')::integer;
    mica := coalesce((line->>'withMica')::boolean, false);
    if p.stock_quantity < qty or (mica and not p.supports_mica_addon) or
       p.price is distinct from (line->>'unitPrice')::numeric or
       (mica and p.mica_addon_price is distinct from (line->>'micaAddonPrice')::numeric) then
      raise exception 'Stock or price changed';
    end if;
    if p.price is null then quoted := true;
    else subtotal := subtotal + qty * (p.price + case when mica then p.mica_addon_price else 0 end);
    end if;
    update public.products set stock_quantity = stock_quantity - qty where id = p.id;
    insert into mathi_private.reservations as r values(old.id,p.id,qty)
      on conflict (order_id,product_id) do update set units = r.units + excluded.units;
  end loop;
  if old.total_amount <> subtotal or old.has_quote_items <> quoted then
    raise exception 'Invalid total';
  end if;
  return new;
end $$;
revoke all on function mathi_private.transition_order() from public, anon, authenticated;
create trigger order_transition before update of status on public.orders
  for each row execute function mathi_private.transition_order();

insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('mathi-products','mathi-products',true,5242880,array['image/jpeg','image/png','image/webp']);
create policy upload_product_photo on storage.objects for insert to authenticated
  with check (bucket_id = 'mathi-products' and exists(select 1 from public.store_admins));
commit;
