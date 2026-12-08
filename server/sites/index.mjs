import { createMcp, readJson } from './mcp.mjs';
import { workerEnvironment } from './environment.mjs';
import { cloudApi } from './api.mjs';
import { requestUser } from './identity.mjs';
import { CloudShotStore } from './shot-store.mjs';

let handle;
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/')) return cloudApi(request, env);
    if (url.pathname !== '/mcp') return env.ASSETS.fetch(request);
    const headers = { 'Cache-Control': 'private, no-store', 'Content-Type': 'application/json; charset=utf-8' };
    if (request.method !== 'POST') return new Response('Method Not Allowed', { status: 405, headers: { Allow: 'POST' } });
    if (request.headers.has('origin') && request.headers.get('origin') !== url.origin) return new Response('Forbidden', { status: 403 });
    if (!request.headers.get('content-type')?.includes('application/json')) return new Response('JSON required', { status: 415 });
    handle ??= createMcp({ site: `${url.origin}/`, environment: () => workerEnvironment(env.ASSETS), readFormat: async (file) => {
      const response = await env.ASSETS.fetch(new Request(`https://assets.local/${file}`));
      if (!response.ok) throw new Error('格式资源读取失败');
      return response.text();
    } });
    let message;
    try { message = await readJson(request); }
    catch { return Response.json({ jsonrpc: '2.0', id: null, error: { code: -32700, message: '无效 JSON 或正文超过 64 KiB' } }, { status: 400, headers }); }
    const result = await handle(message, request.signal, { store: new CloudShotStore(env.DB, requestUser(request)) });
    return result ? Response.json(result, { headers }) : new Response(null, { status: 202, headers });
  },
};
