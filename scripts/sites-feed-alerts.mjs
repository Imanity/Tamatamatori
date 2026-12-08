// Monitor the published Sites feed configuration and the existing Pages data
// distribution path. Never request upstream astronomy providers here.
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { PUBLIC_SITE } from '../src/domain/core/site.ts';
import { publishedFeedConfiguration } from '../src/io/published-feeds.ts';
import { validateOrbitSnapshot } from '../src/domain/stations/orbit-data.ts';
import { validateCometCatalog, COMET_CATALOG_MAX_BYTES } from '../src/domain/comets/comet-catalog.ts';
import { FEEDS, feedState, github } from './feed-alerts.mjs';

export const SITES_MARKER = '<!-- tamatamatori-sites-feeds -->';
const BOT = 'github-actions[bot]';
const expected = publishedFeedConfiguration(true);

export function siteOrigin(value) {
  const url = new URL(value);
  if (url.protocol !== 'https:' || !url.hostname.endsWith('.chatgpt.site') || url.username || url.password || url.search || url.hash || url.pathname !== '/')
    throw new Error('Sites 监测地址应为 HTTPS chatgpt.site 根地址');
  return url.origin;
}

async function jsonResponse(response, maxBytes) {
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  if (!response.headers.get('content-type')?.includes('application/json')) throw new Error('响应不是 JSON');
  const text = await response.text();
  if (new TextEncoder().encode(text).length > maxBytes) throw new Error('响应超出大小限制');
  return JSON.parse(text);
}

/** Reads only our private Site config and its public, CI-published snapshots. */
export async function checkSitesFeeds({ site, token, ciConclusion = 'success', ciRunUrl = '', simulateFailure = false, now = Date.now(), fetchImpl = fetch }) {
  const result = { ok: false, site, source: PUBLIC_SITE, ciConclusion, ciRunUrl, feeds: [], simulated: false, error: null };
  try {
    const origin = siteOrigin(site);
    if (!token) throw new Error('缺少 Sites 服务访问凭据');
    const response = await fetchImpl(`${origin}/feed-config.json?check=${now}`, {
      headers: { 'OAI-Sites-Authorization': `Bearer ${token}` }, redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(20000),
    });
    const config = await jsonResponse(response, 4096);
    if (config?.version !== expected.version || config.source !== expected.source || !config.paths ||
      Object.keys(config.paths).length !== Object.keys(expected.paths).length ||
      Object.entries(expected.paths).some(([key, value]) => config.paths[key] !== value))
      throw new Error('Sites 构建的数据源配置与预期不一致');
    for (const feed of FEEDS) {
      const url = `${PUBLIC_SITE}${feed.path}?sites-check=${now}`;
      const reply = await fetchImpl(url, { headers: { Origin: origin }, redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(20000) });
      const cors = reply.headers.get('access-control-allow-origin');
      if (cors !== '*' && cors !== origin) throw new Error(`${feed.id} 缺少允许 Sites 读取的跨域头`);
      const raw = await jsonResponse(reply, feed.id === 'stations' ? 100000 : COMET_CATALOG_MAX_BYTES);
      const data = feed.id === 'stations' ? validateOrbitSnapshot(raw) : validateCometCatalog(raw);
      result.feeds.push({ id: feed.id, ...feedState(data, now) });
    }
    // A superseded pending run or an intentional cancellation is not a failed
    // publication. Still verify the data currently served to Sites.
    if (!['success', 'cancelled', 'skipped'].includes(ciConclusion))
      throw new Error(`GitHub CI 未完成数据发布（${ciConclusion}），Sites 正沿用此前有效快照`);
    if (simulateFailure) {
      result.simulated = true;
      throw new Error('人工报警演练：验证 Issue 开启、去重与恢复；未发布坏数据，站点实际读取已通过');
    }
    result.ok = true;
  } catch (error) {
    // Do not include request headers, credentials, or provider response bodies.
    result.error = String(error.message ?? error).split(token || '\0').join('[凭据]').slice(0, 1000);
  }
  return result;
}

export function siteAlertActions(result, issues) {
  const mine = issues.filter(issue => !issue.pull_request && issue.user?.login === BOT && String(issue.body ?? '').includes(SITES_MARKER));
  if (!result.ok) return mine.length ? [] : [{ type: 'open' }];
  return mine.map(issue => ({ type: 'close', issue }));
}

function body(result, { owner, runUrl }) {
  return [SITES_MARKER, `${owner ? `@${owner} ` : ''}${result.simulated ? '这是人工报警演练，不代表站点正在发生故障。' : 'Sites 的天体数据读取链路检查失败。'}`,
    '', `- 原因：${result.error}`, `- Sites：${result.site}`, `- 公开数据：${result.source}`,
    ...(result.ciRunUrl ? [`- 数据发布 CI：${result.ciRunUrl}`] : []), `- 监测记录：${runUrl || '本地检查'}`, '',
    '检查 Sites 是否使用最新的数据源配置、公开快照是否可读且允许跨域，以及原 CI 是否成功发布。修复后重新运行本检查；下一次成功会留言并关闭此 Issue。',
    '上游暂停与超过 24 小时未成功更新由原有数据源提醒处理，本 Issue 不重复开这两类提醒。',
    '方案见 `docs/plan/sites-deployment.md`。'].join('\n');
}

export async function runSitesFeedAlerts(options) {
  const { githubToken, repository, owner, runUrl, dryRun = false, fetchImpl = fetch, log = console.log } = options;
  const result = await checkSitesFeeds(options);
  log(JSON.stringify(result));
  const api = github({ token: githubToken, repository, fetchImpl });
  const issues = dryRun && !githubToken ? [] : await api.openIssues();
  const actions = siteAlertActions(result, issues);
  for (const action of actions) {
    if (action.type === 'open') {
      log(`${dryRun ? '[dry-run] ' : ''}开启 Sites 数据链路提醒`);
      if (!dryRun) await api.create(`[Sites] 天体数据链路检查失败${result.simulated ? '（演练）' : ''}`, body(result, { owner, runUrl }));
    } else {
      log(`${dryRun ? '[dry-run] ' : ''}关闭 Sites 数据链路提醒 #${action.issue.number}`);
      if (!dryRun) {
        await api.comment(action.issue.number, `Sites 数据读取已恢复：构建配置、两份快照及跨域响应均通过。${runUrl ? `记录：${runUrl}` : ''}`);
        await api.close(action.issue.number);
      }
    }
  }
  return { result, actions };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const repository = process.env.GITHUB_REPOSITORY ?? 'Imanity/Tamatamatori';
  const dryRun = process.argv.includes('--dry-run');
  const runUrl = process.env.GITHUB_RUN_ID ? `https://github.com/${repository}/actions/runs/${process.env.GITHUB_RUN_ID}` : '';
  if (!dryRun && !process.env.GITHUB_TOKEN) throw new Error('缺少 GITHUB_TOKEN');
  const { result } = await runSitesFeedAlerts({ site: process.env.TMT_SITES_URL, token: process.env.TMT_SITES_ACCESS_TOKEN,
    ciConclusion: process.env.TMT_CI_CONCLUSION || 'success', ciRunUrl: process.env.TMT_CI_RUN_URL || '',
    simulateFailure: process.env.TMT_SIMULATE_FAILURE === 'true', githubToken: process.env.GITHUB_TOKEN,
    repository, owner: process.env.GITHUB_REPOSITORY_OWNER, runUrl, dryRun });
  if (!result.ok) process.exitCode = 1;
}
