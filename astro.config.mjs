import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';

import { optimizeImages } from './scripts/optimize-images.mjs';

export default defineConfig({
  integrations: [
    react(),
    {
      name: 'mathi-images',
      hooks: { 'astro:build:done': ({ dir }) => optimizeImages(dir) },
    },
  ],
  vite: {
    define: {
      'import.meta.env.MATHI_PRODUCTION': JSON.stringify(process.env.VERCEL_ENV === 'production'),
    },
    plugins: [tailwindcss()],
  },
});
