import { readLibrary, SHOT_LIBRARY_LIMIT } from '../../src/domain/shots/shot-library.ts';
import { parseShot, parseShotText, SHOT_NAME_LIMIT, shotLink } from '../../src/domain/shots/shot.ts';

export const LIBRARY_MAX_BYTES = 1_000_000;
export class ShotError extends Error {
  constructor(message, status = 400) { super(message); this.status = status; }
}
export function checkCloudLibrary(input) {
  if (!input || input.version !== 1 || !Array.isArray(input.shots) || input.shots.length > SHOT_LIBRARY_LIMIT)
    throw new ShotError(`机位库格式无效，最多 ${SHOT_LIBRARY_LIMIT} 个条目`);
  if (new TextEncoder().encode(JSON.stringify(input.shots)).byteLength > LIBRARY_MAX_BYTES) throw new ShotError('机位库超过 1 MB，未保存', 413);
  if (!Number.isSafeInteger(input.revision) || input.revision < 0 || input.revision >= Number.MAX_SAFE_INTEGER) throw new ShotError('机位库版本号无效');
  const ids = new Set();
  for (const entry of input.shots) {
    if (entry && typeof entry.id === 'string') {
      if (!entry.id || entry.id.length > 128 || ids.has(entry.id)) throw new ShotError('机位库 id 无效或重复');
      ids.add(entry.id);
    }
  }
  // Keep opaque unreadable entries exactly as the browser importer does.
  return readLibrary({ getItem: () => JSON.stringify(input) });
}

export class CloudShotStore {
  constructor(db, user) { this.db = db; this.user = user; }
  authorize() {
    if (!this.user?.id) throw new ShotError('请先登录后使用云端机位库', 401);
    if (!this.db) throw new ShotError('云端机位库暂不可用，未切换到浏览器存储', 503);
  }
  async read() {
    this.authorize();
    const row = await this.db.prepare('SELECT revision, library_json, updated_at FROM shot_libraries WHERE user_id = ?').bind(this.user.id).first();
    if (!row) return { version: 1, revision: 0, shots: [], updatedAt: null, user: this.user };
    let data;
    try { data = { version: 1, revision: row.revision, shots: JSON.parse(row.library_json) }; checkCloudLibrary(data); }
    catch { throw new ShotError('云端机位数据无法读取，已停止覆盖', 409); }
    return { ...data, updatedAt: row.updated_at, user: this.user };
  }
  async save(input) {
    this.authorize(); checkCloudLibrary(input);
    const previous = await this.read();
    if (previous.revision !== input.revision) throw new ShotError('机位库已在其他设备修改，请重新读取后再保存', 409);
    const json = JSON.stringify(input.shots), updatedAt = new Date().toISOString();
    const reply = previous.revision === 0
      ? await this.db.prepare('INSERT OR IGNORE INTO shot_libraries (user_id, revision, library_json, updated_at) VALUES (?, 1, ?, ?)').bind(this.user.id, json, updatedAt).run()
      : await this.db.prepare('UPDATE shot_libraries SET revision = revision + 1, library_json = ?, updated_at = ? WHERE user_id = ? AND revision = ?').bind(json, updatedAt, this.user.id, input.revision).run();
    if (reply.meta.changes !== 1) throw new ShotError('机位库已在其他设备修改，请重新读取后再保存', 409);
    return { version: 1, revision: input.revision + 1, shots: input.shots, updatedAt, user: this.user };
  }
}

const properties = {
  id: { type: 'string', description: '本人机位 id，取自 list_shots' },
  revision: { type: 'integer', minimum: 0, description: '最近读取的整库版本；版本不符时先重新读取，不能覆盖他人设备的修改' },
};
const schema = (fields, required = []) => ({ type: 'object', properties: fields, required, additionalProperties: false });
export const SHOT_TOOLS = [
  { name: 'list_shots', title: '读取我的云端机位', description: '只读取当前已登录用户的云端机位库，包含完整机位、id、revision 和 #shot= 试看链接。与 Sites 网页是同一份库，不接受用户 id。', inputSchema: schema({}), annotations: { readOnlyHint: true, openWorldHint: false } },
  { name: 'save_shot', title: '保存我的云端机位', description: '将明确选择的具体机位保存到本人云端库；shot 是公开 Shot 对象、JSON 文本或 #shot= 链接，不接收 #solve= 条件链接。先 list_shots 取得 revision；id 仅用于更新已有机位。重复提交完全相同的机位不新建副本。不会保存整个求解区间。', inputSchema: schema({ ...properties, shot: { anyOf: [{ type: 'object' }, { type: 'string' }] } }, ['shot', 'revision']), annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false } },
  { name: 'rename_shot', title: '修改我的机位名称', description: '改名本人已保存的机位，需要其 id 和最近整库 revision；冲突后先读取，不自动覆盖。', inputSchema: schema({ ...properties, name: { type: 'string', minLength: 1, maxLength: SHOT_NAME_LIMIT } }, ['id', 'revision', 'name']), annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false } },
  { name: 'delete_shot', title: '删除我的云端机位', description: '删除本人明确指定的机位；需要 id 与最近整库 revision。删除后不会自动恢复，操作前确认用户有删除意图。', inputSchema: schema(properties, ['id', 'revision']), annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false } },
];

export async function callShotTool(name, args, { store, site }) {
  const tool = SHOT_TOOLS.find(t => t.name === name);
  if (Object.keys(args).some(key => !Object.hasOwn(tool.inputSchema.properties, key))) throw new ShotError('工具参数包含不支持的字段；所属用户由登录身份确定');
  if (!store) throw new ShotError('请先登录后使用云端机位库', 401);
  if (args.id !== undefined && (typeof args.id !== 'string' || !args.id || args.id.length > 128)) throw new ShotError('id 无效');
  const data = await store.read();
  const linked = entry => ({ ...entry, link: shotLink(entry.shot, site) });
  if (name === 'list_shots') {
    const library = readLibrary({ getItem: () => JSON.stringify(data) });
    return { revision: data.revision, shots: library.shots.map(linked), unreadable: library.broken.length };
  }
  if (!Number.isSafeInteger(args.revision) || args.revision < 0) throw new ShotError('revision 无效，请先读取机位库');
  const index = data.shots.findIndex(entry => entry?.id === args.id);
  let entry, changed = [...data.shots];
  if (name === 'save_shot') {
    const parsed = typeof args.shot === 'string' ? parseShotText(args.shot) : parseShot(args.shot);
    if (!parsed.ok) throw new ShotError(`机位无效：${parsed.errors.join('\n')}`);
    const same = args.id ? index : data.shots.findIndex(row => JSON.stringify(row?.shot) === JSON.stringify(parsed.shot));
    if (same >= 0 && JSON.stringify(data.shots[same].shot) === JSON.stringify(parsed.shot)) return { revision: data.revision, unchanged: true, shot: linked(data.shots[same]) };
    if (args.id && index < 0) throw new ShotError('本人机位不存在', 404);
    const now = new Date().toISOString();
    entry = { id: args.id ?? crypto.randomUUID(), createdAt: index >= 0 ? data.shots[index].createdAt : now, updatedAt: now, shot: parsed.shot };
    changed = [entry, ...data.shots.filter(row => row?.id !== entry.id)];
  } else if (name === 'rename_shot') {
    if (index < 0) throw new ShotError('本人机位不存在', 404);
    if (typeof args.name !== 'string' || !args.name.trim() || args.name.length > SHOT_NAME_LIMIT) throw new ShotError('名称无效');
    const current = parseShot(data.shots[index].shot);
    if (!current.ok) throw new ShotError('该机位无法读取，请在网页中处理');
    entry = { ...data.shots[index], shot: { ...current.shot, name: args.name.trim() }, updatedAt: new Date().toISOString() };
    changed[index] = entry;
  } else {
    if (typeof args.id !== 'string' || !args.id) throw new ShotError('id 无效');
    if (index < 0) return { revision: data.revision, deleted: false };
    changed.splice(index, 1);
  }
  await store.save({ version: 1, revision: args.revision, shots: changed });
  return { revision: args.revision + 1, ...(entry ? { shot: linked(entry) } : { deleted: true }) };
}
