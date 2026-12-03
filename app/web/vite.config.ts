import { defineConfig } from 'vite';

// En desarrollo, la API, el MCP y el WebSocket van al servidor local.
const servidor = process.env.ORGANIZADOR_SERVIDOR || 'http://127.0.0.1:3000';

export default defineConfig({
  server: {
    proxy: {
      '/api': servidor,
      '/descargas': servidor,
      '/ws': { target: servidor.replace(/^http/, 'ws'), ws: true },
    },
  },
  build: { outDir: 'dist', emptyOutDir: true },
});
