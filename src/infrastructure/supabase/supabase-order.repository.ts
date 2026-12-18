import type { OrderRepository } from '@domain/orders/order.repository';
import {
  type CreateOrderInput,
} from '@domain/orders/order.schema';
import type { SupabaseClient } from '@supabase/supabase-js';

export class SupabaseOrderRepository implements OrderRepository {
  constructor(private readonly client: SupabaseClient) {}

  async create(
    input: CreateOrderInput,
    totals: { totalAmount: number; hasQuoteItems: boolean }
  ): Promise<void> {
    const { error } = await this.client
      .from('orders')
      .insert({
        customer_name: input.customerName,
        customer_phone: input.customerPhone,
        device_model: input.deviceModel || null,
        notes: input.notes || null,
        items: input.items,
        total_amount: totals.totalAmount,
        has_quote_items: totals.hasQuoteItems,
        status: 'pending_whatsapp',
      });

    if (error) throw error;
  }
}
