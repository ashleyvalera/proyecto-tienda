import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { getSupabaseEnv } from '@infrastructure/config/env';
import type { ProductCategory } from '@domain/products/product.schema';

const env = getSupabaseEnv();
export const db = env
  ? createClient(env.url, env.anonKey, {
      auth: {
        storageKey: 'mathi-admin',
        storage: window.sessionStorage,
        detectSessionInUrl: false,
      },
    })
  : null;

export type Product = {
  id: string;
  name: string;
  slug: string;
  category: ProductCategory;
  subtype: string;
  brand: string;
  device_model: string | null;
  price: number | null;
  compare_at_price: number | null;
  image_url: string;
  stock_quantity: number | null;
  published: boolean;
  featured: boolean;
  supports_mica_addon: boolean;
  mica_addon_price: number;
  updated_at: string;
};
export const labels = {
  pending_whatsapp: 'Pendiente',
  confirmed: 'Confirmado',
  completed: 'Completado',
  cancelled: 'Cancelado',
};
export type Status = keyof typeof labels;
export type Order = {
  id: string;
  customer_name: string;
  customer_phone: string;
  device_model: string | null;
  notes: string | null;
  status: Status;
  created_at: string;
  items: unknown;
  total_amount: number;
  has_quote_items: boolean;
};
export type Inquiry = {
  id: string;
  customer_name: string | null;
  device_model: string | null;
  message: string;
  created_at: string;
  source: string;
};
export const money = (n: number | null) =>
  n === null ? 'Por cotizar' : n.toLocaleString('es-PE', { style: 'currency', currency: 'PEN' });

export async function isAdmin(client: SupabaseClient, userId: string) {
  const { data, error } = await client
    .from('store_admins')
    .select('user_id')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw error;
  return data?.user_id === userId;
}

async function rows<T>(client: SupabaseClient, table: string, sort: string): Promise<T[]> {
  const result: T[] = [];
  for (;;) {
    const { data, error, count } = await client
      .from(table)
      .select('*', { count: 'exact' })
      .order(sort, { ascending: false })
      .order('id')
      .range(result.length, result.length + 499);
    if (error || !data) throw error;
    result.push(...(data as T[]));
    if (!data.length || result.length >= (count ?? result.length)) return result;
  }
}

export async function snapshot(client: SupabaseClient, userId: string) {
  if (!(await isAdmin(client, userId))) throw new Error('access');
  const [products, orders, inquiries] = await Promise.all([
    rows<Product>(client, 'products', 'updated_at'),
    rows<Order>(client, 'orders', 'created_at'),
    rows<Inquiry>(client, 'inquiries', 'created_at'),
  ]);
  return { products, orders, inquiries };
}
