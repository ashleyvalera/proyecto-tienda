import { useEffect, useState } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  ArrowUpRight,
  LogOut,
  RefreshCw,
  Plus,
  Package,
  ShoppingBag,
  MessagesSquare,
  LayoutDashboard,
} from 'lucide-react';
import { BrandLogo } from '@components/brand/BrandLogo';
import { db, labels, money, snapshot, type Order, type Product, type Status } from './data';
import { Editor } from './Editor';
import './admin.css';

const sections = ['Resumen', 'Productos', 'Pedidos', 'Consultas'] as const;
const icons = [LayoutDashboard, Package, ShoppingBag, MessagesSquare];
const date = (iso: string) =>
  new Date(iso).toLocaleString('es-PE', {
    timeZone: 'America/Lima',
    dateStyle: 'medium',
    timeStyle: 'short',
  });
const steps: Record<Status, Status[]> = {
  pending_whatsapp: ['confirmed', 'cancelled'],
  confirmed: ['completed', 'cancelled'],
  completed: [],
  cancelled: [],
};
const actions = {
  confirmed: 'Confirmar',
  completed: 'Completar',
  cancelled: 'Cancelar',
  pending_whatsapp: '',
};

export function Admin() {
  const [uid, setUid] = useState<string | null | undefined>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!db) return;
    const { data } = db.auth.onAuthStateChange((_, session) => setUid(session?.user.id ?? null));
    return () => data.subscription.unsubscribe();
  }, []);
  async function login(e: React.SyntheticEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!db || busy) return;
    const form = new FormData(e.currentTarget);
    setBusy(true);
    setError('');
    try {
      const { error } = await db.auth.signInWithPassword({
        email: String(form.get('email')).trim(),
        password: String(form.get('password')),
      });
      if (error) throw error;
    } catch {
      setError('No se pudo iniciar sesión. Verifica tus datos y tu conexión.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="admin">
      <header>
        <div className="shell flex items-center justify-between gap-3 py-4">
          <BrandLogo />
          {uid && db ? (
            <button
              onClick={() => {
                void db?.auth.signOut({ scope: 'local' }).finally(() => {
                  sessionStorage.removeItem('mathi-admin');
                  window.location.reload();
                });
                setUid(null);
              }}
            >
              <LogOut size={16} />
              Salir
            </button>
          ) : (
            <a href="/">Ver tienda ↗</a>
          )}
        </div>
      </header>
      {!db ? (
        <p className="shell py-12" role="alert">
          Falta configurar Supabase para acceder al panel.
        </p>
      ) : uid === undefined ? (
        <p className="shell py-12">Verificando sesión…</p>
      ) : uid ? (
        <Panel key={uid} client={db} uid={uid} />
      ) : (
        <form onSubmit={login} className="card mx-auto mt-16 grid max-w-sm gap-5">
          <div>
            <small>La casita de Mathi</small>
            <h1>Administración</h1>
          </div>
          <label>
            Correo electrónico
            <input type="email" name="email" autoComplete="username" required />
          </label>
          <label>
            Contraseña
            <input type="password" name="password" autoComplete="current-password" required />
          </label>
          {error && <p role="alert">{error}</p>}
          <button className="primary" disabled={busy}>
            {busy ? 'Verificando…' : 'Ingresar'}
          </button>
        </form>
      )}
    </div>
  );
}

function Panel({ client, uid }: { client: SupabaseClient; uid: string }) {
  const [data, setData] = useState<Awaited<ReturnType<typeof snapshot>>>();
  const [version, setVersion] = useState(0);
  const [section, setSection] = useState<(typeof sections)[number]>('Resumen');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('');
  const [editing, setEditing] = useState<Product | 'new'>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  function refresh() {
    setData(undefined);
    setError('');
    setVersion((n) => n + 1);
  }
  useEffect(() => {
    let active = true;
    snapshot(client, uid)
      .then((result) => {
        if (active) setData(result);
      })
      .catch((reason) => {
        if (active)
          setError(
            reason?.message === 'access'
              ? 'Esta cuenta no tiene acceso administrativo.'
              : 'No se pudo cargar el panel. Verifica la conexión y la configuración del proyecto.',
          );
      });
    return () => {
      active = false;
    };
  }, [client, uid, version]);

  function go(next: typeof section) {
    setSection(next);
    setQuery('');
    setFilter('');
    setEditing(undefined);
    setError('');
    setNotice('');
  }
  async function transition(order: Order, next: Status) {
    if (
      busy ||
      !window.confirm(
        actions[next] +
          ' pedido de ' +
          order.customer_name +
          ' por ' +
          money(order.total_amount) +
          '?',
      )
    )
      return;
    setBusy(true);
    setNotice('');
    setError('');
    try {
      const { error } = await client
        .from('orders')
        .update({ status: next })
        .eq('id', order.id)
        .eq('status', order.status)
        .select('id')
        .single();
      if (error) throw error;
      setNotice('Pedido actualizado.');
      refresh();
    } catch {
      setError(
        'No se pudo actualizar el pedido. Actualiza el panel y revisa el estado, los precios y las existencias.',
      );
    } finally {
      setBusy(false);
    }
  }
  if (!data)
    return (
      <main className="shell py-12">
        {error ? (
          <>
            <p role="alert">{error}</p>
            <button onClick={refresh}>Reintentar</button>
          </>
        ) : (
          'Cargando panel…'
        )}
      </main>
    );
  const { products, orders, inquiries } = data;
  const pending = orders.filter((o) => o.status === 'pending_whatsapp');
  const sold = orders.filter((o) => o.status === 'completed' && !o.has_quote_items);
  const matches = (...values: unknown[]) =>
    values.join(' ').toLowerCase().includes(query.trim().toLowerCase());
  const visibleOrders = orders.filter(
    (o) => (!filter || filter === o.status) && matches(o.customer_name, o.customer_phone, o.id),
  );
  const visibleProducts = products.filter((p) =>
    matches(p.name, p.brand, p.device_model, p.category, p.subtype),
  );
  const questions = inquiries.filter((q) => matches(q.message, q.customer_name, q.device_model));
  return (
    <main className="shell pb-16">
      <nav>
        {sections.map((name, i) => {
          const Icon = icons[i];
          return (
            <button
              key={name}
              aria-current={name === section ? 'page' : undefined}
              disabled={busy}
              onClick={() => go(name)}
            >
              <Icon size={16} />
              {name}
            </button>
          );
        })}
      </nav>
      <div className="my-6 flex flex-wrap items-center justify-between gap-3">
        <h1>{section}</h1>
        {!editing && (
          <div className="flex gap-2">
            <button disabled={busy} onClick={refresh}>
              <RefreshCw size={15} />
              Actualizar
            </button>
            {section === 'Productos' && (
              <button className="primary" onClick={() => setEditing('new')}>
                <Plus size={15} />
                Nuevo producto
              </button>
            )}
          </div>
        )}
      </div>
      {error && <p role="alert">{error}</p>}
      {notice && (
        <p role="status" className="mb-4 text-emerald-800">
          {notice}
        </p>
      )}
      {section === 'Resumen' ? (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              ['Ventas completadas', money(sold.reduce((sum, o) => sum + o.total_amount, 0))],
              ['Pedidos pendientes', pending.length],
              ['Sin contar', products.filter((p) => p.stock_quantity === null).length],
              ['Agotados', products.filter((p) => p.stock_quantity === 0).length],
            ].map(([title, value]) => (
              <div key={title} className="card">
                <small>{title}</small>
                <strong className="mt-2 block text-xl tracking-tight sm:text-2xl">{value}</strong>
              </div>
            ))}
          </div>
          <p className="mt-3 text-xs text-zinc-500">
            El total histórico excluye pedidos con artículos por cotizar.
          </p>
          <div className="mt-7 grid gap-5 md:grid-cols-2">
            <div className="card">
              <h2>Pedidos recientes</h2>
              {!orders.length && <p>Sin pedidos registrados.</p>}
              {orders.slice(0, 5).map((o) => (
                <div className="line" key={o.id}>
                  <div>
                    {o.customer_name}
                    <small>{date(o.created_at)}</small>
                  </div>
                  <span>{labels[o.status]}</span>
                </div>
              ))}
              <button onClick={() => go('Pedidos')}>
                Ver pedidos <ArrowUpRight size={14} />
              </button>
            </div>
            <div className="card">
              <h2>Inventario por revisar</h2>
              {products
                .filter((p) => p.stock_quantity === null || p.stock_quantity <= 3)
                .slice(0, 5)
                .map((p) => (
                  <div className="line" key={p.id}>
                    {p.name}
                    <span>{p.stock_quantity ?? 'Sin contar'}</span>
                  </div>
                ))}
              <button onClick={() => go('Productos')}>
                Ver productos <ArrowUpRight size={14} />
              </button>
            </div>
          </div>
        </>
      ) : (
        !editing && (
          <div className="mb-4 flex flex-wrap gap-3">
            <input
              className="max-w-sm"
              type="search"
              aria-label="Buscar"
              placeholder={'Buscar en ' + section.toLowerCase()}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            {section === 'Pedidos' && (
              <select
                aria-label="Estado"
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
              >
                <option value="">Todos los estados</option>
                {Object.entries(labels).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            )}
          </div>
        )
      )}
      {section === 'Productos' &&
        (editing ? (
          <Editor
            client={client}
            item={editing === 'new' ? undefined : editing}
            close={() => setEditing(undefined)}
            saved={() => {
              setEditing(undefined);
              setNotice('Producto guardado.');
              refresh();
            }}
          />
        ) : (
          <div className="card">
            {!visibleProducts.length && <p>Sin productos para mostrar.</p>}
            {visibleProducts.map((p) => (
              <div className="line" key={p.id}>
                <img
                  className="size-12 rounded-lg object-cover"
                  src={p.image_url}
                  alt=""
                  loading="lazy"
                />
                <div className="min-w-32 flex-1">
                  <b>{p.name}</b>
                  <small>
                    {p.brand} · {p.subtype}
                  </small>
                </div>
                <div className="w-32">
                  {money(p.price)}
                  <small>{p.published ? 'Publicado' : 'Oculto'}</small>
                </div>
                <span className="w-28">
                  {p.stock_quantity === null ? 'Sin contar' : p.stock_quantity + ' uds.'}
                </span>
                <button
                  onClick={() => {
                    setNotice('');
                    setEditing(p);
                    window.scrollTo(0, 0);
                  }}
                >
                  Editar
                </button>
              </div>
            ))}
          </div>
        ))}
      {section === 'Pedidos' && (
        <div className="grid gap-3">
          {!visibleOrders.length && <p>Sin pedidos para mostrar.</p>}
          {visibleOrders.map((o) => (
            <article className="card" key={o.id}>
              <div className="flex flex-wrap justify-between gap-2">
                <b>
                  {o.customer_name} · {o.customer_phone}
                </b>
                <span>{labels[o.status]}</span>
              </div>
              <small>
                {date(o.created_at)} · {o.id.slice(0, 8)} · {o.device_model}
              </small>
              <ul className="my-3">
                {Array.isArray(o.items) &&
                  o.items.map((line, i) => (
                    <li key={i}>
                      {String(line?.quantity)} × {String(line?.name)}{' '}
                      {line?.withMica === true && ' + mica'}
                    </li>
                  ))}
              </ul>
              {o.notes && <p>{o.notes}</p>}
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <b className="mr-auto">
                  {money(o.total_amount)} {o.has_quote_items && '+ cotización'}
                </b>
                {steps[o.status].map((next) => (
                  <button
                    disabled={busy}
                    key={next}
                    className={next === 'cancelled' ? '' : 'primary'}
                    onClick={() => transition(o, next)}
                  >
                    {actions[next]}
                  </button>
                ))}
              </div>
            </article>
          ))}
        </div>
      )}
      {section === 'Consultas' && (
        <div className="grid gap-3">
          {!questions.length && <p>Sin consultas para mostrar.</p>}
          {questions.map((q) => (
            <article key={q.id} className="card">
              <b>{q.customer_name || 'Visitante'}</b>
              <small>
                {date(q.created_at)} {q.device_model}
              </small>
              <p className="mt-3">{q.message}</p>
            </article>
          ))}
        </div>
      )}
    </main>
  );
}
