import type { CreateInquiryInput } from './inquiry.schema';

export interface InquiryRepository {
  create(input: CreateInquiryInput): Promise<void>;
}
