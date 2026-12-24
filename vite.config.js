import { defineConfig } from 'vite';

export default defineConfig({
  // Rutas relativas: la carpeta dist funciona en cualquier subruta (GitHub Pages, itch.io…).
  base: './',
  build: {
    // main.js y core/engine.js usan `await` de nivel superior.
    target: 'esnext',
    // Los modelos y las animaciones son datos: pesan a propósito.
    chunkSizeWarningLimit: 12_000,
    rollupOptions: {
      input: { game: 'index.html', gallery: 'gallery/index.html' },
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/three')) {
            return 'three';
          }
          if (id.includes('/src/data/')) {
            return 'models';
          }
        },
      },
    },
  },
});
