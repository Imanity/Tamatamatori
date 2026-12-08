import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { checkSitesFeeds, runSitesFeedAlerts, siteAlertActions, siteOrigin, SITES_MARKER } from '../../scripts/sites-feed-alerts.mjs';
import { publishedFeedConfiguration } from '../../src/io/published-feeds.ts';
import { PUBLIC_SITE } from '../../src/domain/core/site.ts';

const site = 'https://tamatamatori.test.chatgpt.site';
const now = Date.parse('2026-12-08T12:00:00Z');
const stations = JSON.parse(await readFile(new URL('../../public/orbits/stations.json', import.meta.url)));
const comets = JSON.parse(await readFile(new URL('../../public/comets/catalog.json', import.meta.url)));
const issue = { number: 31, user: { login: 'github-actions[bot]' }, body: SITES_MARKER };
function fixture({ config = publishedFeedConfiguration(true), cors = '*', badFeed = false, issues = [] } = {}) {
  const calls = [];
  const fetchImpl = async (url, options = {}) => {
    calls.push({ url, ...options });
    if (url.startsWith(site)) {
      assert.equal(options.headers['OAI-Sites-Authorization'], 'Bearer site-secret');
      assert.equal(options.redirect, 'error');
      return Response.json(config);
    }
    if (url.startsWith(PUBLIC_SITE)) {
      assert.equal(options.headers['OAI-Sites-Authorization'], undefined);
      assert.equal(options.headers.Origin, site);
      assert.equal(options.redirect, 'error');
      return Response.json(badFeed ? {} : url.includes('/orbits/') ? stations : comets, { headers: { 'Access-Control-Allow-Origin': cors } });
    }
    if (url.includes('/issues?state=open')) return Response.json(issues);
    if (options.method === 'POST' || options.method === 'PATCH') return Response.json({ number: 31 });
    throw new Error(`Unexpected request: ${url}`);
  };
  return { calls, fetchImpl };
}
const check = (fake, extra = {}) => checkSitesFeeds({ site, token: 'site-secret', now, fetchImpl: fake.fetchImpl, ...extra });
const run = (fake, extra = {}) => runSitesFeedAlerts({ site, token: 'site-secret', now, fetchImpl: fake.fetchImpl,
  githubToken: 'github-secret', repository: 'Imanity/Tamatamatori', owner: 'Imanity', log: () => {}, ...extra });

test('Sites 监测核对真实配置与完整快照，凭据仅发给 Sites，旧数据状态交给原有报警', async () => {
  const fake = fixture();
  const result = await check(fake);
  assert.equal(result.ok, true);
  assert.deepEqual(result.feeds.map(feed => feed.id), ['stations', 'comets']);
  assert.ok(result.feeds.every(feed => ['running', 'stale', 'paused'].includes(feed.state)));
  assert.equal(fake.calls.length, 3);
  assert.ok(fake.calls.every(call => call.signal instanceof AbortSignal));
  assert.equal((await check(fixture({ cors: site }))).ok, true);
  for (const url of ['http://test.chatgpt.site', 'https://evil.test', 'https://test.chatgpt.site/path', 'https://user:pass@test.chatgpt.site'])
    assert.throws(() => siteOrigin(url));
});

test('Sites 配置、跨域、无效快照、访问失败与发布失败分别报错；错误不带凭据', async () => {
  assert.match((await check(fixture({ config: { ...publishedFeedConfiguration(true), source: 'https://evil.test/' } }))).error, /配置/);
  assert.match((await check(fixture({ cors: 'https://other.test' }))).error, /跨域/);
  assert.equal((await check(fixture({ badFeed: true }))).ok, false);
  assert.match((await check(fixture(), { ciConclusion: 'failure' })).error, /未完成数据发布/);
  assert.equal((await check(fixture(), { ciConclusion: 'cancelled' })).ok, true, 'superseded CI is not a failed publish');
  const failed = await checkSitesFeeds({ site, token: 'site-secret', fetchImpl: async () => { throw new Error('site-secret failed'); } });
  assert.doesNotMatch(failed.error, /site-secret/);
  const simulated = await check(fixture(), { simulateFailure: true });
  assert.equal(simulated.simulated, true);
  assert.match(simulated.error, /人工报警演练/);
  assert.equal(simulated.feeds.length, 2, 'exercise the live path before injecting failure');
});

test('Sites 故障开单、重复失败去重、恢复留言关闭，只操作机器人标记 Issue', async () => {
  const bad = fixture({ config: {}, issues: [] });
  const opened = await run(bad);
  assert.deepEqual(opened.actions, [{ type: 'open' }]);
  assert.ok(bad.calls.some(call => call.method === 'POST' && JSON.parse(call.body).body.includes(SITES_MARKER)));
  const duplicate = fixture({ config: {}, issues: [issue] });
  assert.deepEqual((await run(duplicate)).actions, []);
  const recovered = fixture({ issues: [issue] });
  assert.equal((await run(recovered)).actions[0].type, 'close');
  assert.deepEqual(recovered.calls.filter(call => call.method && call.method !== 'GET').map(call => call.method), ['POST', 'PATCH']);
  assert.deepEqual(siteAlertActions({ ok: true }, [{ ...issue, user: { login: 'Imanity' } }, { ...issue, pull_request: {} }]), []);
  const dry = fixture({ config: {} });
  await run(dry, { dryRun: true });
  assert.ok(dry.calls.every(call => !call.method || call.method === 'GET'));
});

test('Sites 监测沿用 CI 完成事件，不增加调度；仅执行可信主分支，不给公开请求附加服务凭据', async () => {
  const workflow = await readFile(new URL('../../.github/workflows/sites-feeds.yml', import.meta.url), 'utf8');
  assert.match(workflow, /workflow_run:[\s\S]*workflows: \[CI\]/);
  assert.doesNotMatch(workflow, /schedule:|cron:/);
  assert.match(workflow, /head_repository\.full_name == github\.repository/);
  assert.match(workflow, /event != 'pull_request'/);
  assert.match(workflow, /ref: main/);
  assert.match(workflow, /TMT_SITES_ACCESS_TOKEN: \$\{\{ secrets\.TMT_SITES_ACCESS_TOKEN \}\}/);
  const ci = await readFile(new URL('../../.github/workflows/ci.yml', import.meta.url), 'utf8');
  assert.ok(ci.indexOf('上传 Pages 构建产物') < ci.indexOf('run: npm run build:sites'));
});
