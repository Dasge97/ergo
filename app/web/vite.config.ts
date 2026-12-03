import { defineConfig, type Plugin } from 'vite';
import { VERSION } from './src/cambios';

// En desarrollo, la API, el MCP y el WebSocket van al servidor local.
const servidor = process.env.ORGANIZADOR_SERVIDOR || 'http://127.0.0.1:3000';

// dist/version.json: las ventanas abiertas lo consultan para saber si hay una versión nueva de la web
const version = (): Plugin => ({
  name: 'version-ergo',
  generateBundle() {
    this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ version: VERSION }) });
  },
});

export default defineConfig({
  plugins: [version()],
  server: {
    proxy: {
      '/api': servidor,
      '/descargas': servidor,
      '/ws': { target: servidor.replace(/^http/, 'ws'), ws: true },
    },
  },
  build: { outDir: 'dist', emptyOutDir: true },
});
