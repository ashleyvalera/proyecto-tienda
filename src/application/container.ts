import type { InquiryRepository } from '@domain/inquiries/inquiry.repository';
import type { OrderRepository } from '@domain/orders/order.repository';
import type { ProductRepository } from '@domain/products/product.repository';
import { LocalProductRepository } from '@infrastructure/local/local-repositories';
import { getSupabaseClient } from '@infrastructure/supabase/client';
import { SupabaseInquiryRepository } from '@infrastructure/supabase/supabase-inquiry.repository';
import { SupabaseOrderRepository } from '@infrastructure/supabase/supabase-order.repository';
import { SupabaseProductRepository } from '@infrastructure/supabase/supabase-product.repository';

export interface AppContainer {
  productRepository: ProductRepository;
  orderRepository: OrderRepository;
  inquiryRepository: InquiryRepository;
  dataSource: 'supabase' | 'local';
}

let containerInstance: AppContainer | null = null;

export function getAppContainer(): AppContainer {
  if (containerInstance) {
    return containerInstance;
  }

  const supabase = getSupabaseClient();

  if (supabase) {
    containerInstance = {
      productRepository: new SupabaseProductRepository(supabase),
      orderRepository: new SupabaseOrderRepository(supabase),
      inquiryRepository: new SupabaseInquiryRepository(supabase),
      dataSource: 'supabase',
    };
  } else {
    if (!import.meta.env.DEV || import.meta.env.PUBLIC_SUPABASE_URL || import.meta.env.PUBLIC_SUPABASE_ANON_KEY) {
      throw new Error('Configuración de Supabase incompleta.');
    }
    const unavailable = async (): Promise<never> => {
      throw new Error('El catálogo de demostración no registra solicitudes.');
    };
    containerInstance = {
      productRepository: new LocalProductRepository(),
      orderRepository: { create: unavailable },
      inquiryRepository: { create: unavailable },
      dataSource: 'local',
    };
  }

  return containerInstance;
}
