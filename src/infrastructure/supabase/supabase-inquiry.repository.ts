import type { InquiryRepository } from '@domain/inquiries/inquiry.repository';
import {
  type CreateInquiryInput,
} from '@domain/inquiries/inquiry.schema';
import type { SupabaseClient } from '@supabase/supabase-js';

export class SupabaseInquiryRepository implements InquiryRepository {
  constructor(private readonly client: SupabaseClient) {}

  async create(input: CreateInquiryInput): Promise<void> {
    const { error } = await this.client
      .from('inquiries')
      .insert({
        customer_name: input.customerName || null,
        device_model: input.deviceModel || null,
        message: input.message,
        source: input.source,
      });

    if (error) throw error;
  }
}
