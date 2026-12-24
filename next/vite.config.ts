import { defineConfig, type Plugin } from 'vite';
import { cacheDirFor } from './scripts/board.mjs';

const cachePerPort: Plugin = {
    name: 'uksf:cache-per-port',
    apply: 'serve',
    config: ({ cacheDir, server }) => (cacheDir || !server?.port ? undefined : { cacheDir: cacheDirFor(server.port) })
};

export default defineConfig({ plugins: [cachePerPort], optimizeDeps: { entries: ['**/*.html', '!design/reports/**'] } });
