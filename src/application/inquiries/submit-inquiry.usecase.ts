import { CreateInquiryInputSchema } from '@domain/inquiries/inquiry.schema';
import { buildWhatsappUrl } from '@domain/shared/whatsapp.service';
import { getAppContainer } from '../container';

export type SubmitInquiryResult =
  | {
      ok: true;
      whatsappUrl: string;
    }
  | {
      ok: false;
      error: string;
    };

export async function submitInquiryUseCase(
  rawInput: unknown,
): Promise<SubmitInquiryResult> {
  const parsed = CreateInquiryInputSchema.safeParse(rawInput);

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? 'Por favor verifica tu mensaje.',
    };
  }

  const input = parsed.data;
  const parts: string[] = [];
  if (input.customerName) parts.push(`Hola, soy ${input.customerName}.`);
  if (input.deviceModel) parts.push(`Modelo de celular: ${input.deviceModel}.`);
  parts.push(input.message);

  const whatsappUrl = buildWhatsappUrl(parts.join('\n'));
  try {
    await getAppContainer().inquiryRepository.create(input);
    return { ok: true, whatsappUrl };
  } catch {
    return {
      ok: false,
      error: 'No pudimos confirmar el registro. Conservamos tu mensaje. Puedes usar WhatsApp directo.',
    };
  }
}
