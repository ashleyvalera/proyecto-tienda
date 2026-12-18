// Run in an isolated Node environment with @electric-sql/pglite installed.
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const db = new PGlite();
const exec = (sql) => db.exec(sql);
const file = (path) => readFileSync('supabase/' + path, 'utf8');
const scalar = async (sql) => Object.values((await db.query(sql)).rows[0])[0];
const uid = '10000000-0000-4000-8000-000000000001';
await exec(`
  create role anon;
  create role authenticated;
  create schema auth;
  create table auth.users(id uuid primary key);
  insert into auth.users values ('${uid}');
  create function auth.uid() returns uuid language sql as
    $$select current_setting('test.uid', true)::uuid$$;
  grant usage on schema auth to authenticated;
  create schema storage;
  create table storage.buckets(id text primary key, name text, public boolean,
    file_size_limit int, allowed_mime_types text[]);
  create table storage.objects(bucket_id text);
  alter table storage.objects enable row level security;
  grant usage on schema storage to authenticated;
  grant insert on storage.objects to authenticated;
`);
await exec(file('schema.sql').replace('create extension if not exists "pgcrypto";', ''));
await exec(file('seed.sql'));
await exec(file('migrations/202612180001_admin.sql'));
await exec(`insert into public.store_admins values ('${uid}')`);
const p = (await db.query('select * from products where price = 35 limit 1')).rows[0];
const stock = () => scalar(`select stock_quantity from products where id='${p.id}'`);
assert.equal(await stock(), null);
const line = {
  productId: p.id,
  slug: p.slug,
  name: p.name,
  quantity: 2,
  unitPrice: 35,
  withMica: false,
};
const order = (name, status = 'pending_whatsapp', items = [line]) =>
  `insert into orders(customer_name, customer_phone, items, status, total_amount)
    values ('${name}', '900000000', '${JSON.stringify(items)}','${status}',70)`;
const change = (name, status) =>
  exec(`update orders set status='${status}' where customer_name='${name}'`);
await exec('set role anon');
await exec(order('A'));
await exec(order('B'));
await exec(order('C', 'pending_whatsapp', [line, line]));
await exec("insert into inquiries(message) values ('Consulta')");
await assert.rejects(exec(order('D', 'completed')));
await assert.rejects(exec('select * from orders'));
await assert.rejects(exec('select * from inquiries'));
await assert.rejects(exec('update products set stock_quantity=10'));
await exec("set role authenticated; set test.uid='20000000-0000-4000-8000-000000000002'");
assert.equal(await scalar('select count(*)::int from orders'), 0);
assert.equal(await scalar('select count(*)::int from inquiries'), 0);
await assert.rejects(exec(`insert into store_admins values (auth.uid())`));
await assert.rejects(exec("insert into storage.objects values ('mathi-products')"));
await change('A', 'cancelled');
await exec(`set test.uid='${uid}'`);
assert.equal(await scalar('select count(*)::int from orders'), 3);
assert.equal(await scalar('select count(*)::int from inquiries'), 1);
await exec("insert into storage.objects values ('mathi-products')");
await assert.rejects(change('A', 'confirmed'));
await exec(`update products set stock_quantity=2 where id='${p.id}'`);
await assert.rejects(change('A', 'completed'));
await assert.rejects(change('C', 'confirmed'));
assert.equal(await stock(), 2);
await change('A', 'confirmed');
assert.equal(await stock(), 0);
await exec('set role anon');
assert.equal(await scalar(`select count(*)::int from products where id='${p.id}'`), 0);
await exec('set role authenticated');
await assert.rejects(change('B', 'confirmed'));
await change('A', 'cancelled');
assert.equal(await stock(), 2);
await assert.rejects(change('A', 'cancelled'));
await change('B', 'confirmed');
await change('B', 'completed');
await assert.rejects(change('B', 'cancelled'));
assert.equal(await stock(), 0);
await db.close();
console.log('OK: membership, writes, state transitions, rollback, stock and cancellation');
