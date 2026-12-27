import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { getLocale, setLocale, preferredLocale, subscribeLocale, message, t, generated, formatDate, formatNumber } from '../../src/domain/i18n/locale.ts';
import { initialPlan } from '../../src/domain/core/plan.ts';
import { shotFromPlan, shareCode } from '../../src/domain/shots/shot.ts';
import { zoneCity, zoneGenericName, searchTimeZones } from '../../src/domain/time/time-zones.ts';
import { searchTargets } from '../../src/domain/sky/target-search.ts';
import { CREDITS } from 'keshiki-engine/data/credits';
import { displaySolveValue, solveReport } from '../../src/domain/solve/solve-report.ts';

const read = locale => JSON.parse(readFileSync(new URL(`../../src/data/locales/${locale}.json`, import.meta.url), 'utf8'));
const placeholders = value => [...value.matchAll(/\{\d+\}/g)].map(match => match[0]).sort();

test('三语词典完整且保留相同变量，英语没有残留中文', () => {
  const source = read('zh-CN');
  assert.ok(Object.keys(source).length > 2000);
  for (const locale of ['en', 'ja']) {
    const dict = read(locale);
    assert.deepEqual(Object.keys(dict).sort(), Object.keys(source).sort());
    for (const [key, value] of Object.entries(dict)) {
      assert.ok(value.trim(), `${locale}: ${key}`);
      assert.deepEqual(placeholders(value), placeholders(key), `${locale}: ${key}`);
      if (locale === 'en') assert.doesNotMatch(value, /\p{Script=Han}/u, key);
    }
  }
});

test('预览画面的数据来源来自渲染库，每一条说明都有英日译文', () => {
  // Comets, stations, meteors, forecast, tides and geomagnetic activity come from the application's own feeds, credited in its own words.
  const own = ['彗星轨道根数', '空间站的轨道根数', '流星雨参数', '天气预报与往年云量', '潮汐', '地磁活动预报'];
  const texts = CREDITS.flatMap(({ title, credits }) => [title, ...credits.filter(({ use }) => !own.includes(use)).flatMap(({ use, name, terms, changes }) => [use, name, terms, changes])]);
  const chinese = texts.filter(text => text && /\p{Script=Han}/u.test(text));
  assert.ok(chinese.length > 30, `${chinese.length}`);
  for (const locale of ['en', 'ja']) {
    const dict = read(locale);
    assert.deepEqual(chinese.filter(text => !dict[text]), [], locale);
  }
});

test('浏览器语言按优先级匹配中英日，未知语言回退中文', () => {
  assert.equal(preferredLocale(['fr-FR', 'ja-JP']), 'ja');
  assert.equal(preferredLocale(['en-GB', 'zh-TW']), 'en');
  assert.equal(preferredLocale(['zh-Hant-HK']), 'zh-CN');
  assert.equal(preferredLocale(['de-DE']), 'zh-CN');
});

test('词典失败保留原语言，并发切换仅采用最后选择且通知可解除', async () => {
  await setLocale('zh-CN');
  let notifications = 0;
  const unsubscribe = subscribeLocale(() => notifications++);
  await assert.rejects(setLocale('en', async () => { throw new Error('offline'); }), /offline/);
  assert.equal(getLocale(), 'zh-CN');
  let finish;
  const pending = setLocale('en', () => new Promise(resolve => { finish = resolve; }));
  await setLocale('ja', async () => read('ja'));
  finish({ '地图': 'Map' });
  assert.equal(await pending, false);
  assert.equal(t('地图'), '地図');
  assert.equal(notifications, 1);
  unsubscribe();
  await setLocale('zh-CN');
  assert.equal(notifications, 1);
});

test('文本插值保留用户原文与标记，不改变机位编码或数值', async () => {
  const snapshot = JSON.stringify(initialPlan);
  const encoded = shareCode(shotFromPlan(initialPlan, '地图'));
  await setLocale('en');
  assert.equal(t('地图'), 'Map');
  assert.equal(message('已保存「{0}」', ['地图']), 'Saved “地图”');
  assert.equal(message('已保存「{0}」', ['<script>{0}</script>']), 'Saved “<script>{0}</script>”');
  assert.equal(t('已保存「地图」'), 'Saved “地图”');
  assert.equal(t('未登记的错误 42'), '未登记的错误 42');
  assert.equal(t(123.45), 123.45);
  assert.equal(t('constructor'), 'constructor');
  assert.doesNotMatch(generated('7 天内 7 天、79 段，共 707 分钟'), /\p{Script=Han}/u);
  assert.doesNotMatch(generated('白天、黄金 · 月亮在天上'), /\p{Script=Han}/u);
  assert.equal(generated('初亏 05:20:11（12.3°） · 食甚 06:10:00（22.3°）'), 'Partial begins 05:20:11 (12.3°) · Maximum eclipse 06:10:00 (22.3°)');
  assert.equal(generated('高潮 05:20 +0.4 m，低潮 11:20 -0.3 m'), 'High tide 05:20 +0.4 m, Low tide 11:20 -0.3 m');
  assert.equal(generated('最高 78° · 两端东南、西北'), 'Highest 78° · ends at SE and NW');
  assert.doesNotMatch(generated('另有 136 分钟视线被地形挡住，102 段几乎重合的已合并'), /\p{Script=Han}/u);
  assert.equal(JSON.stringify(initialPlan), snapshot);
  assert.equal(shareCode(shotFromPlan(initialPlan, '地图')), encoded);
  assert.equal(formatNumber(1234.5), '1,234.5');
  assert.equal(formatDate(new Date('2026-11-29T12:00:00Z'), { weekday: 'long', timeZone: 'UTC' }), 'Sunday');
  await setLocale('zh-CN');
});

test('时区显示可本地化但偏移与 IANA id 不变，日语城市名可搜索', () => {
  const instant = '2026-11-29T12:00:00Z';
  assert.equal(zoneCity('Asia/Tokyo', 'en'), 'Tokyo');
  assert.equal(zoneCity('Asia/Tokyo', 'ja'), '東京');
  assert.match(zoneGenericName('Asia/Tokyo', instant, 'en'), /Japan/);
  assert.match(zoneGenericName('Asia/Tokyo', instant, 'ja'), /日本/);
  assert.ok(searchTimeZones('ニューヨーク', instant).includes('America/New_York'));
});

test('中英日天体搜索指向同一目录 id，导出翻译保留自定义名称与链接', async () => {
  const queries = ['织女星', 'Vega', 'ベガ'].map(query => searchTargets(initialPlan, query).map(row => row.id));
  assert.ok(queries[0].length);
  assert.deepEqual(queries[0], queries[1]);
  assert.deepEqual(queries[0], queries[2]);
  await setLocale('en');
  const request = { name: '地图', targets: [{ type: 'ground' }] };
  assert.equal(displaySolveValue({ label: '名称', value: '地图' }, request, generated), '地图');
  assert.equal(displaySolveValue({ label: '目标 1', value: '地图 · 画面中心' }, request, generated), '地图 · Centre of the frame');
  const full = { format: 'tamatamatori.solve', version: 2, name: '地图', targets: [{ type: 'ground', name: '地图', latitude: 35, longitude: 138, reference: 'ground', height: 0, base: null, frame: { x: .5, y: .5 }, tolerance: .03 }],
    camera: { mode: 'free', maxDistance: 30000 }, time: { mode: 'range', date: '2027-01-01', days: 1 }, filters: [] };
  const report = solveReport({ request: full, link: 'https://example.com/#solve=example', timeZone: 'Asia/Tokyo', basis: '标准折射', status: '没有结果。', header: [], rows: [], localize: generated });
  assert.ok(report.includes('地图'));
  assert.ok(report.includes('https://example.com/#solve=example'));
  assert.doesNotMatch(report.replaceAll('地图', ''), /\p{Script=Han}/u);
  await setLocale('zh-CN');
});
