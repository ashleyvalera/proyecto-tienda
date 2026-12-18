import { calculateCartSummary } from '@domain/cart/cart.schema';
import {
  CreateOrderInputSchema,
  type CreateOrderInput,
} from '@domain/orders/order.schema';
import {
  buildCartOrderMessage,
  buildWhatsappUrl,
} from '@domain/shared/whatsapp.service';
import { getAppContainer } from '../container';

export type CreateOrderResult =
  | {
      ok: true;
      whatsappUrl: string;
    }
  | {
      ok: false;
      fieldErrors: Record<string, string>;
      formError?: string;
    };

export async function createOrderUseCase(
  rawInput: unknown,
): Promise<CreateOrderResult> {
  const parsed = CreateOrderInputSchema.safeParse(rawInput);

  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? 'form');
      if (!fieldErrors[key]) {
        fieldErrors[key] = issue.message;
      }
    }
    return {
      ok: false,
      fieldErrors,
      formError: 'Revisa los campos marcados antes de continuar.',
    };
  }

  const input: CreateOrderInput = parsed.data;
  const { subtotal, hasQuoteItems } = calculateCartSummary(input.items);

  const message = buildCartOrderMessage({
    customerName: input.customerName,
    customerPhone: input.customerPhone,
    deviceModel: input.deviceModel,
    notes: input.notes,
    items: input.items,
    totalAmount: subtotal,
    hasQuoteItems,
  });

  const whatsappUrl = buildWhatsappUrl(message);
  try {
    const { productRepository, orderRepository } = getAppContainer();
    const products = new Map((await productRepository.findAll()).map(p => [p.id, p]));
    for (const item of input.items) {
      const product = products.get(item.productId);
      if (!product?.inStock || product.slug !== item.slug || product.price !== item.unitPrice ||
          (item.withMica && (!product.supportsMicaAddon || product.micaAddonPrice !== item.micaAddonPrice))) {
        return {
          ok: false,
          fieldErrors: {},
          formError: `Cambió el precio o la disponibilidad de ${item.name}. Retíralo y vuelve a elegirlo en el catálogo actualizado.`,
        };
      }
    }
    await orderRepository.create(input, { totalAmount: subtotal, hasQuoteItems });
    return { ok: true, whatsappUrl };
  } catch {
    return {
      ok: false,
      fieldErrors: {},
      formError: 'No pudimos confirmar el registro. Conservamos tu carrito. Verifica tu pedido con la tienda antes de reenviarlo.',
    };
  }
}
