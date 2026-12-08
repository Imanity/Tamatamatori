// Node adapter; the numerical tool core is also used by the Sites Worker.
export * from './solve-core.mjs';
import { search as coreSearch, DEFAULT_TERRAIN_URL } from './solve-core.mjs';
import { nodeEnvironment } from './solve-node.mjs';
export function search(prepared, options = {}) {
  return coreSearch(prepared, { ...options, environment: options.environment ?? nodeEnvironment(options.terrain ?? DEFAULT_TERRAIN_URL) });
}
