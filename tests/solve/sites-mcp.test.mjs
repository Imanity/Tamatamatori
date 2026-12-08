import test from 'node:test';
import assert from 'node:assert/strict';
import { createMcp, chunkPrepared, readJson } from '../../server/sites/mcp.mjs';
import { prepare, search, resultObject } from '../../scripts/lib/solve-run.mjs';

const site = 'https://example.chatgpt.site/';
const flat = { terrain: async () => () => 0, lightPollution: async () => ({ artificialMcd: 0.02 }) };
const request = { format: 'tamatamatori.solve', version: 2,
  targets: [{ type: 'ground', landmark: 'tokyo-skytree', frame: { x: 0.5, y: 0.35 } },
    { type: 'body', body: 'moon', frame: { x: 0.5, y: 0.35 } }],
  camera: { mode: 'free', maxDistance: 30000 }, time: { mode: 'range', date: '2026-11-25', days: 30 }, timeZone: 'Asia/Tokyo' };
function harness(options = {}) {
  const handle = createMcp({ environment: () => flat, readFormat: async (file) => file, site, ...options });
  const rpc = (method, params, signal) => handle({ jsonrpc: '2.0', id: 1, method, params }, signal);
  const tool = async (name, args, signal) => (await rpc('tools/call', { name, arguments: args }, signal)).result;
  return { handle, rpc, tool };
}

test('Sites MCP：发现、工具列表、格式、校验和输入错误；只读链接使用本站', async () => {
  const { handle, rpc, tool } = harness();
  assert.deepEqual((await rpc('server/discover')).result.supportedVersions, ['2026-07-28']);
  assert.deepEqual((await rpc('tools/list')).result.tools.map(t => t.name), ['solve', 'validate_request', 'describe_format', 'list_shots', 'save_shot', 'rename_shot', 'delete_shot']);
  assert.equal((await tool('describe_format', { format: 'solve' })).content[0].text, 'solve-format.md');
  assert.match((await tool('describe_format', { schema: true })).content[0].text, /schema/);
  assert.equal((await tool('validate_request', { request })).structuredContent.canSearch, true);
  assert.ok((await tool('validate_request', { request })).structuredContent.requestLink.startsWith(site));
  for (const args of [{}, { request: [] }, { request, shot: 3 }, { request, maxResults: 201 }, { request, offsetDays: -1 }])
    assert.equal((await tool('solve', args)).isError, true);
  assert.equal((await rpc('missing')).error.code, -32601);
  assert.equal((await handle({ jsonrpc: '2.0', method: 'notifications/initialized' })), null);
});

test('Sites 分段：完整覆盖 30 天且末段 2 天，保留原请求；夜间拍摄日跨夏令时按日历推进', () => {
  const prepared = prepare(request);
  const slices = [0, 7, 14, 21, 28].map(offset => chunkPrepared(prepared, offset));
  assert.equal(slices.reduce((n, s) => n + s.coverage.completedDays, 0), 30);
  assert.equal(slices.at(-1).coverage.completedDays, 2);
  assert.equal(slices.at(-1).coverage.complete, true);
  assert.equal(slices[0].prepared.request.time.days, 30);
  assert.equal(slices[0].prepared.composition.time.days, 7);
  const dst = prepare({ ...request, timeZone: 'America/New_York', time: { mode: 'range', date: '2026-10-31', days: 30 } });
  assert.equal(chunkPrepared(dst, 7).coverage.startDate, '2026-11-07');
  assert.throws(() => chunkPrepared(prepared, 30), /超出/);
});

test('Sites 搜索：与同输入本地求解逐项一致；日期续查与本轮数量截断分别标记', async () => {
  const { tool } = harness();
  const value = (await tool('solve', { request, maxResults: 1 })).structuredContent;
  assert.equal(value.searchCoverage.completedDays, 7);
  assert.equal(value.searchCoverage.complete, false);
  assert.equal(value.continuation.arguments.offsetDays, 7);
  assert.ok(value.truncated.total > value.truncated.shown);
  const chunk = chunkPrepared(prepare(request));
  const local = resultObject(chunk.prepared, await search(chunk.prepared, { environment: flat }), { site, maxResults: 1 });
  assert.deepEqual(value.results, local.results);
  assert.deepEqual(value.counts, local.counts);
  const last = (await tool('solve', { request, offsetDays: 28 })).structuredContent;
  assert.equal(last.searchCoverage.complete, true);
  assert.equal(last.continuation, undefined);
  assert.equal(last.searchCoverage.completedDays, 2);
});

test('Sites 取消、超时与并发：不返回成功或无解；完成后可再次校验', async () => {
  let entered;
  const started = new Promise(resolve => { entered = resolve; });
  const environment = () => ({ ...flat, terrain: async (_points, signal) => {
    entered();
    if (!signal.aborted) await new Promise(resolve => signal.addEventListener('abort', resolve, { once: true }));
    return () => 0;
  } });
  const { tool } = harness({ environment, timeoutMs: 15 });
  const pending = tool('solve', { request });
  await started;
  assert.match((await tool('solve', { request })).content[0].text, /另一次搜索/);
  assert.match((await pending).content[0].text, /超时/);
  const aborted = new AbortController(); aborted.abort();
  assert.match((await tool('solve', { request }, aborted.signal)).content[0].text, /取消/);
  assert.equal((await tool('validate_request', { request })).structuredContent.canSearch, true);
});

test('Sites 正文限制：接收普通 JSON，拒绝无效与超大正文', async () => {
  const post = body => new Request(site, { method: 'POST', body });
  assert.deepEqual(await readJson(post('{"id":1}')), { id: 1 });
  await assert.rejects(() => readJson(post('{')), SyntaxError);
  await assert.rejects(() => readJson(post('x'.repeat(65537))), /65536/);
});
