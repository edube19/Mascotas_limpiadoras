import { defineConfig } from 'vite';

export default defineConfig({
  // './' permite subir la carpeta dist/ a cualquier hosting estático (itch.io, etc.)
  base: './',
  server: { port: 5173 },
  // Phaser pesa ~1.2 MB; no es un problema para este juego.
  build: { chunkSizeWarningLimit: 1600 },
  test: { include: ['tests/**/*.test.js'] },
});
