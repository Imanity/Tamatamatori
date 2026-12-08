import { Temporal } from '@js-temporal/polyfill';
import { TOOLS } from '../../scripts/lib/solver-tools.mjs';
import { parseShot, prepare, resultObject, search, validation } from '../../scripts/lib/solve-core.mjs';
import { SOLVE_SCHEMA_FILE, SHOT_SCHEMA_FILE } from '../../src/domain/core/site.ts';
import { SHOT_TOOLS, callShotTool, ShotError } from './shot-store.mjs';

export const MAX_DAYS = 7;
const MAX_BODY = 65536;
const text = (value) => ({ type: 'text', text: typeof value === 'string' ? value : JSON.stringify(value) });
const toolError = (message) => ({ content: [text(message)], isError: true });
const structured = (value) => ({ content: [text(value)], structuredContent: value });
const tools = [...TOOLS.map(tool => ({ ...tool, description: tool.description.replace('在本机运行', '在 Sites 云端运行') +
  (tool.name === 'solve' ? ' 日期每轮最多 7 个拍摄日；用 searchCoverage 查看完成范围，按 continuation 继续。truncated 只表示本轮结果数量截断。' : ''),
  inputSchema: tool.name === 'solve' ? { ...tool.inputSchema, properties: { ...tool.inputSchema.properties,
    offsetDays: { type: 'integer', minimum: 0, default: 0, description: '从原请求起始日期跳过多少个已完成拍摄日；使用上一轮 continuation 的值续查。' },
  } } : tool.inputSchema,
})), ...SHOT_TOOLS];

export function chunkPrepared(prepared, offsetDays = 0) {
  const time = prepared.composition.time;
  if (!Number.isInteger(offsetDays) || offsetDays < 0) throw new Error('offsetDays 应为非负整数');
  if (time.mode !== 'range' || prepared.strategy.kind === 'grounds') {
    if (offsetDays !== 0) throw new Error('单一时刻或两个地面点不使用 offsetDays');
    return { prepared, coverage: { complete: true, offsetDays: 0, totalDays: time.mode === 'range' ? time.days : null } };
  }
  if (offsetDays >= time.days) throw new Error('offsetDays 已超出原请求日期范围');
  const days = Math.min(MAX_DAYS, time.days - offsetDays);
  const date = Temporal.PlainDate.from(time.date).add({ days: offsetDays }).toString();
  return {
    prepared: { ...prepared, composition: { ...prepared.composition, time: { ...time, date, days } } },
    coverage: { complete: offsetDays + days === time.days, offsetDays, totalDays: time.days, completedDays: days,
      startDate: date, lastDate: Temporal.PlainDate.from(date).add({ days: days - 1 }).toString(),
      nextOffsetDays: offsetDays + days < time.days ? offsetDays + days : null,
      dateMeaning: '拍摄日；夜间搜索按该时区中午到次日中午' },
  };
}

export async function readJson(request, maxBody = MAX_BODY) {
  const reader = request.body?.getReader();
  if (!reader) throw new Error('缺少 JSON 请求正文');
  let bytes = 0;
  const chunks = [];
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > maxBody) throw new Error(`请求超过 ${maxBody} 字节`);
      chunks.push(value);
    }
  } finally { await reader.cancel().catch(() => {}); }
  const all = new Uint8Array(bytes);
  let at = 0;
  for (const chunk of chunks) { all.set(chunk, at); at += chunk.length; }
  return JSON.parse(new TextDecoder().decode(all));
}

export function createMcp({ environment, readFormat, site, now = () => Date.now(), timeoutMs = 60000 } = {}) {
  let busy = false;
  async function call(name, args, requestSignal, context) {
    if (!args || typeof args !== 'object' || Array.isArray(args)) return toolError('arguments 应为对象');
    if (SHOT_TOOLS.some(tool => tool.name === name)) {
      try { return structured(await callShotTool(name, args, { ...context, site })); }
      catch (error) { return toolError(error instanceof ShotError ? error.message : '云端机位库暂不可用，未保存'); }
    }
    if (name === 'describe_format') {
      const format = args.format ?? 'solve';
      if (!['solve', 'shot'].includes(format) || (args.schema !== undefined && typeof args.schema !== 'boolean')) return toolError('format 或 schema 无效');
      const file = args.schema ? format === 'solve' ? SOLVE_SCHEMA_FILE : SHOT_SCHEMA_FILE : `${format}-format.md`;
      return { content: [text(await readFormat(file))] };
    }
    if (!['solve', 'validate_request'].includes(name)) return toolError(`未知工具：${name}`);
    if (args.request == null || !['string', 'object'].includes(typeof args.request) || Array.isArray(args.request)) return toolError('缺少或无效的 request');
    let shotPlan = null;
    if (args.shot != null && args.shot !== '') {
      if (typeof args.shot !== 'string') return toolError('shot 应为机位链接或 JSON 文本');
      const shot = parseShot(args.shot);
      if (!shot.ok) return toolError(`shot 无效：${shot.errors.join('\n')}`);
      shotPlan = shot.plan;
    }
    const prepared = prepare(args.request, { shotPlan, now: now(), labels: { fallback: '工具缺省', shot: '取自 shot 参数的机位', shotDate: '取自 shot 参数的日期' } });
    if (name === 'validate_request') return structured(validation(prepared, { site }));
    if (prepared.status !== 'ready') return toolError(prepared.errors?.join('\n') ?? prepared.solvable.message);
    const max = args.maxResults ?? 20;
    if (!Number.isInteger(max) || max < 1 || max > 200) return toolError('maxResults 应为 1—200 的整数');
    if (busy) return toolError('云端正在执行另一次搜索，请稍后重试；本次尚未开始计算。');
    const chunk = chunkPrepared(prepared, args.offsetDays ?? 0);
    busy = true;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort('timeout'), timeoutMs);
    const signal = AbortSignal.any([controller.signal, requestSignal ?? new AbortController().signal]);
    try {
      const searched = await search(chunk.prepared, { environment: environment(), signal });
      if (searched.status === 'cancelled') return toolError(controller.signal.aborted ? '本轮搜索超时，未完成；请缩小日期或范围后重试。' : '本轮搜索已取消，未完成。');
      if (searched.status !== 'done') return toolError(`搜索失败：${searched.message}`);
      const result = resultObject(chunk.prepared, searched, { site, maxResults: max });
      result.searchCoverage = chunk.coverage;
      if (!chunk.coverage.complete) {
        const request = { ...result.request, time: { ...result.request.time, date: prepared.composition.time.date } };
        result.continuation = { tool: 'solve', arguments: { request, ...(args.shot ? { shot: args.shot } : {}), maxResults: max, offsetDays: chunk.coverage.nextOffsetDays } };
      }
      result.execution = 'Sites Worker；link 预览单机位，requestLink 重新载入原请求，不是已保存的完整结果';
      return structured(result);
    } finally { clearTimeout(timeout); busy = false; }
  }
  return async (message, signal, context = {}) => {
    const id = message?.id ?? null;
    const response = (result) => ({ jsonrpc: '2.0', id, result });
    const error = (code, text) => ({ jsonrpc: '2.0', id, error: { code, message: text } });
    if (!message || message.jsonrpc !== '2.0' || typeof message.method !== 'string' || Array.isArray(message)) return error(-32600, '无效请求');
    if (message.id === undefined) return null;
    if (message.method === 'server/discover') return response({ supportedVersions: ['2026-07-28'], capabilities: { tools: {} },
      serverInfo: { name: 'tamatamatori', version: '0.1.0' }, instructions: '先 describe_format，再 validate_request 与 solve。使用 continuation 完成剩余日期；数值以求解器为准，交付结果 link 供用户预览确认。' });
    if (message.method === 'initialize') return response({ protocolVersion: '2026-07-28', capabilities: { tools: {} }, serverInfo: { name: 'tamatamatori', version: '0.1.0' } });
    if (message.method === 'ping') return response({});
    if (message.method === 'tools/list') return response({ tools });
    if (message.method !== 'tools/call') return error(-32601, '未知方法');
    try { return response(await call(message.params?.name, message.params?.arguments ?? {}, signal, context)); }
    catch (failure) { return response(toolError(failure instanceof Error ? failure.message : String(failure))); }
  };
}
