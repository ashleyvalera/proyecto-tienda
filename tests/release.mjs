import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import sharp from 'sharp';

const read = path => readFileSync('dist/' + path, 'utf8');
const home = read('index.html');
const catalog = read('catalogo/index.html');
const sitemap = read('sitemap.xml');
const robots = read('robots.txt');
const production = process.argv.includes('--production');
const indexed = home.includes('content="index, follow"');
const origin = home.match(/rel="canonical" href="(https:\/\/[^/"]+)\/"/)?.[1];

if (production) {
  assert(indexed && origin, 'La compilación no está habilitada para producción. Revisa el dominio, VERCEL_ENV y Supabase.');
  assert(existsSync('dist/admin/index.html'), 'Falta integrar el panel administrativo.');
  assert(!home.includes('prod-funda-') && !catalog.includes('prod-funda-'), 'Se detectaron productos de ejemplo.');
}
if (indexed) assert(origin, 'Falta el dominio canónico.');
for (const [path, html] of [['/', home], ['/catalogo/', catalog]]) {
  assert.match(html, /<title>[^<]+<\/title>/);
  assert.match(html, /name="description" content="[^"]+"/);
  assert(html.includes('property="og:title"'));
  assert(html.includes(indexed ? 'content="index, follow"' : 'content="noindex, nofollow"'));
  if (origin) {
    assert(html.includes('rel="canonical" href="' + origin + path + '"'));
    assert(html.includes('property="og:url" content="' + origin + path + '"'));
    assert(html.includes('property="og:image" content="' + origin + '/images/hero-earbuds.jpg"'));
    assert(html.includes('name="twitter:image"'));
  }
  if (indexed) assert(sitemap.includes('<loc>' + origin + path + '</loc>'));
}
if (origin) {
  const json = home.match(/<script[^>]*type="application\/ld\+json"[^>]*>(.*?)<\/script>/s);
  assert(json, 'Faltan los datos de la tienda.');
  const store = JSON.parse(json[1]);
  assert.equal(store.url, origin + '/');
  assert.equal(store['@type'], 'Store');
}
assert.equal((sitemap.match(/<loc>/g) ?? []).length, indexed ? 2 : 0);
assert.equal(robots.includes('Sitemap:'), indexed);
if (indexed) assert(robots.includes('Sitemap: ' + origin + '/sitemap.xml'));
assert(!sitemap.includes('/admin') && !sitemap.includes('/404'));
assert(read('404.html').includes('noindex'));
if (existsSync('dist/admin/index.html')) assert(read('admin/index.html').includes('noindex'));
assert(home.includes('rel="preload" href="/images/hero-earbuds.jpg"'));
assert(statSync("dist/images/hero-earbuds.jpg").size < 200000, "Revisa el peso de la portada");
for (const name of readdirSync('public/images').filter(name => /\.jpe?g$/i.test(name))) {
  const path = '/images/' + name;
  assert(statSync('dist' + path).size <= statSync('public' + path).size, path);
  const { format, width } = await sharp('dist' + path).metadata();
  assert(format === 'jpeg' && width > 0, path);
}
console.log('OK · metadatos, indexación, sitemap, 404 e imágenes', { indexed });
