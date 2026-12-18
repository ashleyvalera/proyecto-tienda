import type { CreateOrderInput } from './order.schema';

export interface OrderRepository {
  create(
    input: CreateOrderInput,
    totals: { totalAmount: number; hasQuoteItems: boolean }
  ): Promise<void>;
}
