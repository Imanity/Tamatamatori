import { defineConfig } from 'vite';
import { cloudflare } from '@cloudflare/vite-plugin';
import { cp, mkdir } from 'node:fs/promises';

export default defineConfig({
  plugins: [cloudflare({ viteEnvironment: { name: 'server' }, config: {
    name: 'tamatamatori', main: './server/sites/index.mjs', compatibility_date: '2026-12-08',
    assets: { directory: './dist/client', binding: 'ASSETS', run_worker_first: ['/mcp'] },
  } }), {
    name: 'sites-hosting-manifest',
    async closeBundle() {
      await mkdir('dist/.openai', { recursive: true });
      await cp('.openai/hosting.json', 'dist/.openai/hosting.json');
    },
  }],
});
