import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFile } from 'node:fs/promises';
import { CloudShotStore, callShotTool } from '../../server/sites/shot-store.mjs';
import { cloudApi } from '../../server/sites/api.mjs';
import { createMcp } from '../../server/sites/mcp.mjs';
import { shotFromPlan } from '../../src/domain/shots/shot.ts';
import { initialPlan } from '../../src/domain/core/plan.ts';

const migration = await readFile(new URL('../../drizzle/0000_daily_mister_fear.sql', import.meta.url), 'utf8');
const userA = { id: 'test-a', email: 'a@example.test', displayName: 'A' }, userB = { id: 'test-b', email: 'b@example.test', displayName: 'B' };
function database(t) {
  const sql = new DatabaseSync(':memory:'); sql.exec(migration); t.after(() => sql.close());
  return { sql, prepare(query) { return { bind(...args) { return {
    async first() { return sql.prepare(query).get(...args) ?? null; },
    async run() { const result = sql.prepare(query).run(...args); return { meta: { changes: Number(result.changes) } }; },
  }; } }; } };
}
const shot = shotFromPlan(initialPlan, '数据库验收机位');
const entry = { id: 'one', createdAt: '2026-12-09T00:00:00Z', updatedAt: '2026-12-09T00:00:00Z', shot };
const site = 'https://example.chatgpt.site';
const req = (method = 'GET', body, user = userA, headers = {}) => new Request(site + '/api/shots', { method,
  headers: { ...(user ? { 'oai-authenticated-user-id': user.id, 'oai-authenticated-user-email': user.email, 'X-Tamatamatori-Account': user.id } : {}), 'Content-Type': 'application/json', ...headers },
  ...(body ? { body: JSON.stringify(body) } : {}) });

test('云端 D1 SQL：两人机位隔离、保存后重建连接仍可读、过期版本不覆盖', async t => {
  const db = database(t), a = new CloudShotStore(db, userA), b = new CloudShotStore(db, userB);
  await a.save({ version: 1, revision: 0, shots: [entry] });
  assert.equal((await b.read()).shots.length, 0);
  assert.deepEqual((await new CloudShotStore(db, userA).read()).shots, [entry]);
  await assert.rejects(() => a.save({ version: 1, revision: 0, shots: [] }), error => error.status === 409);
  assert.deepEqual((await a.read()).shots, [entry]);
  await assert.rejects(() => new CloudShotStore(db, null).read(), error => error.status === 401);
});

test('云端并发 SQL：首次创建与后续更新各只有一个版本条件写入成功', async t => {
  const db = database(t), a = new CloudShotStore(db, userA);
  for (const revision of [0, 1]) {
    const results = await Promise.allSettled([a.save({ version: 1, revision, shots: [entry] }), a.save({ version: 1, revision, shots: [] })]);
    assert.equal(results.filter(r => r.status === 'fulfilled').length, 1);
    assert.equal(results.find(r => r.status === 'rejected').reason.status, 409);
  }
});

test('云端 API：无身份、跨来源、账号切换与正文用户字段不允许写；响应不缓存', async t => {
  const env = { DB: database(t) }, input = { version: 1, revision: 0, shots: [entry] };
  assert.equal((await cloudApi(req('GET', null, null), env)).status, 401);
  assert.equal((await cloudApi(req('PUT', input, userA, { Origin: 'https://evil.test' }), env)).status, 403);
  assert.equal((await cloudApi(req('PUT', input, userA, { 'X-Tamatamatori-Account': userB.id }), env)).status, 409);
  assert.equal((await cloudApi(req('PUT', { ...input, userId: userB.id }), env)).status, 400);
  const reply = await cloudApi(req('PUT', input), env);
  assert.equal(reply.status, 200); assert.match(reply.headers.get('Cache-Control'), /no-store/);
  assert.equal((await cloudApi(req('GET', null, userB), env)).status, 200);
  assert.equal((await (await cloudApi(req('GET', null, userB), env)).json()).shots.length, 0);
});

test('云端机位工具：按当前请求身份读写，重复保存不重复；改名、删除与冲突', async t => {
  const db = database(t), store = new CloudShotStore(db, userA), context = { store, site: site + '/' };
  const first = await callShotTool('save_shot', { shot, revision: 0 }, context);
  assert.ok(first.shot.link.includes('#shot='));
  const duplicate = await callShotTool('save_shot', { shot, revision: 0 }, context);
  assert.equal(duplicate.unchanged, true); assert.equal(duplicate.revision, 1);
  const other = await callShotTool('list_shots', {}, { store: new CloudShotStore(db, userB), site });
  assert.equal(other.shots.length, 0);
  await assert.rejects(() => callShotTool('list_shots', { userId: userB.id }, context), /所属用户/);
  const renamed = await callShotTool('rename_shot', { id: first.shot.id, name: '新名称', revision: 1 }, context);
  assert.equal(renamed.shot.shot.name, '新名称');
  await assert.rejects(() => callShotTool('delete_shot', { id: first.shot.id, revision: 1 }, context), error => error.status === 409);
  await callShotTool('delete_shot', { id: first.shot.id, revision: 2 }, context);
  assert.equal((await store.read()).shots.length, 0);
});

test('云端完整校验与故障：损坏条目可往返，不允许重复 id／超量，数据库故障不写备用库', async t => {
  const db = database(t), store = new CloudShotStore(db, userA);
  await store.save({ version: 1, revision: 0, shots: [entry, { id: 'broken', shot: { version: 999 } }] });
  assert.equal((await store.read()).shots.length, 2);
  await assert.rejects(() => store.save({ version: 1, revision: 1, shots: [entry, entry] }), /重复/);
  await assert.rejects(() => store.save({ version: 1, revision: 1, shots: Array(201).fill(null) }), /200/);
  const reply = await cloudApi(req(), { DB: { prepare() { throw new Error('private database error'); } } });
  assert.equal(reply.status, 503); assert.doesNotMatch(await reply.text(), /private database/);
  const handle = createMcp({ site });
  const response = await handle({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'list_shots', arguments: {} } });
  assert.equal(response.result.isError, true); assert.match(response.result.content[0].text, /登录/);
});
