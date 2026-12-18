import { isSupabaseConfigured } from '@infrastructure/config/env';

function readOrigin(value?: string) {
  if (!value?.trim()) return null;
  const url = new URL(value.trim());
  if (url.protocol !== 'https:' || url.href !== url.origin + '/' ||
      url.hostname === 'localhost' || url.hostname.endsWith('.invalid')) {
    throw new Error('PUBLIC_SITE_URL debe contener solo el origen HTTPS de la tienda.');
  }
  return url.origin;
}

export const origin = readOrigin(import.meta.env.PUBLIC_SITE_URL);
export const indexable = Boolean(origin && import.meta.env.MATHI_PRODUCTION && isSupabaseConfigured());
export const paths = ['/', '/catalogo/'];
