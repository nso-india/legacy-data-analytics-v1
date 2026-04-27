import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';
import path from 'path';

export default defineConfig({
  plugins: [sveltekit()],
  base: '/ai-data-extract-fe/',
  optimizeDeps: {
    include: [
      '@docling/docling-components',
      '@docling/docling-core'
    ],
    exclude: []
  },
  resolve: {
    alias: [
      {
        find: '@docling/docling-components',
        replacement: path.resolve(__dirname, './packages/docling-components/dist/index.es.js')
      },
      {
        find: '@docling/docling-core',
        replacement: path.resolve(__dirname, './packages/docling-core')
      }
    ]
  },
  server: {
    port: 3001,
    fs: {
      // Allow serving files from the project root and packages
      allow: [
        path.resolve(__dirname, '..'),
        path.resolve(__dirname, './packages')
      ]
    }
  }
});
