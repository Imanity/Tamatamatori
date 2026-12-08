import { defineConfig } from 'vite';
import { cloudflare } from '@cloudflare/vite-plugin';
import { cp, mkdir } from 'node:fs/promises';

export default defineConfig({
  plugins: [cloudflare({ viteEnvironment: { name: 'server' }, config: {
    name: 'tamatamatori', main: './server/sites/index.mjs', compatibility_date: '2026-12-08',
    assets: { directory: './dist/client', binding: 'ASSETS', run_worker_first: ['/mcp', '/api/*'] },
    d1_databases: [{ binding: 'DB', database_name: 'tamatamatori', database_id: '00000000-0000-4000-8000-000000000000' }],
  } }), {
    name: 'sites-hosting-manifest',
    async closeBundle() {
      await mkdir('dist/.openai', { recursive: true });
      await cp('.openai/hosting.json', 'dist/.openai/hosting.json');
      await cp('drizzle', 'dist/.openai/drizzle', { recursive: true });
    },
  }],
});
