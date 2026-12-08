import { requestUser } from './identity.mjs';
import { CloudShotStore, LIBRARY_MAX_BYTES, ShotError } from './shot-store.mjs';
import { readJson } from './mcp.mjs';

export async function cloudApi(request, env) {
  const url = new URL(request.url), user = requestUser(request);
  const headers = { 'Cache-Control': 'private, no-store', Vary: 'Cookie' };
  const json = (value, status = 200) => Response.json(value, { status, headers });
  if (url.pathname === '/api/session' && request.method === 'GET') return json({ user });
  if (url.pathname !== '/api/shots') return json({ error: '接口不存在' }, 404);
  if (!user) return json({ error: '请先登录后使用云端机位库' }, 401);
  if (url.search) return json({ error: '机位库不接受查询参数；所属用户由登录身份确定' }, 400);
  if (request.headers.has('origin') && request.headers.get('origin') !== url.origin) return json({ error: '请求来源无效' }, 403);
  const store = new CloudShotStore(env.DB, user);
  try {
    if (request.method === 'GET') return json(await store.read());
    if (request.method !== 'PUT') return json({ error: '不支持的方法' }, 405);
    if (request.headers.get('x-tamatamatori-account') !== user.id) throw new ShotError('登录账号已变化，请重新读取机位库后保存', 409);
    if (!request.headers.get('content-type')?.includes('application/json')) return json({ error: '请求必须为 JSON' }, 415);
    let data;
    try { data = await readJson(request, LIBRARY_MAX_BYTES + 4096); } catch { throw new ShotError('请求无效或超过 1 MB', 413); }
    if (!data || Object.keys(data).some(key => !['version', 'revision', 'shots'].includes(key))) throw new ShotError('机位库参数无效，不接受所属用户字段');
    return json(await store.save(data));
  } catch (error) {
    return json({ error: error instanceof ShotError ? error.message : '云端机位库暂不可用，未切换到浏览器存储' }, error instanceof ShotError ? error.status : 503);
  }
}
