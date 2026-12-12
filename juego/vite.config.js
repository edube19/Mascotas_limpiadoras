import { defineConfig } from 'vite';

export default defineConfig({
  // './' permite subir la carpeta dist/ a cualquier hosting estático (itch.io, etc.)
  base: './',
  server: { port: 5173 },
  // Phaser + SheetJS pesan ~1.8 MB (~0.5 MB comprimido); no es un problema para este juego.
  build: { chunkSizeWarningLimit: 2000 },
  test: { include: ['tests/**/*.test.js'] },
});
