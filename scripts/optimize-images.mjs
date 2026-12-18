import { readdir, readFile, writeFile } from 'node:fs/promises';
import sharp from 'sharp';

const source = new URL('../public/images/', import.meta.url);

export async function optimizeImages(dir) {
  const output = new URL('images/', dir);
  let total = 0;
  let served = 0;

  // El catálogo y los carritos conservan las mismas rutas y el mismo formato.
  for (const file of await readdir(source)) {
    if (!/\.jpe?g$/i.test(file)) continue;
    const original = await readFile(new URL(file, source));
    const optimized = await sharp(original)
      .autoOrient()
      .resize({ width: 1440, height: 1440, fit: 'inside', withoutEnlargement: true })
      .jpeg({ quality: 86, mozjpeg: true, progressive: true })
      .toBuffer();
    const result = optimized.length < original.length ? optimized : original;
    await writeFile(new URL(file, output), result);
    total += original.length;
    served += result.length;
  }
  console.log('JPEG locales (bytes)', { total, served });
}
