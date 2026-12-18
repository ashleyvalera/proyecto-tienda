import { indexable, origin } from '../lib/public-site';

export function GET() {
  // Los robots deben poder leer la etiqueta noindex en las vistas previas.
  const sitemap = indexable ? 'Sitemap: ' + origin + '/sitemap.xml\n' : '';
  return new Response('User-agent: *\nAllow: /\n' + sitemap, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
}
