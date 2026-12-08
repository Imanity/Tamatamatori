import { parseArgs } from 'node:util';
import { build, createBuilder } from 'vite';
import { rm } from 'node:fs/promises';
import { resolve, relative } from 'node:path';
const { values } = parseArgs({ options: { mode: { type: 'string' }, base: { type: 'string' }, outDir: { type: 'string' } } });
const sites = values.mode === 'sites' || process.env.VITE_SITES_FEEDS === '1';
if (sites) {
  const output = resolve('dist');
  if (relative(process.cwd(), output) !== 'dist') throw new Error('Invalid build directory');
  await rm(output, { recursive: true, force: true });
}
await build({ mode: sites ? 'sites' : values.mode, ...(values.base ? { base: values.base } : {}),
  build: { ...(values.outDir ? { outDir: values.outDir } : {}), ...(sites ? { outDir: 'dist/client' } : {}) } });
if (sites) {
  const builder = await createBuilder({ configFile: 'vite.sites.config.ts' });
  await builder.build(builder.environments.server);
}
