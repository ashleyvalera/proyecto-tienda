import { indexable, origin, paths } from '../lib/public-site';

export function GET() {
  const entries = indexable ? paths.map(path => '<url><loc>' + origin + path + '</loc></url>').join('\n') : '';
  return new Response('<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + entries + '</urlset>', {
      headers: { 'Content-Type': 'application/xml; charset=utf-8' },
    });
}
