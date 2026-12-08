const DEFAULT_MAX_RESULTS = 20;
const requestProperty = {
  description: '推算请求 v2：JSON 对象，或它的 JSON 文本、#solve= 链接（v1 也可，会转换）。字段见 describe_format。',
  anyOf: [{ type: 'object' }, { type: 'string' }],
};
const shotProperty = {
  type: 'string',
  description: '可选：作为当前计划的机位链接（#shot=）或机位 JSON 文本，提供请求没写的镜头、离地高度、日期与时区。不给时为 24 mm 全画幅 3:2 横幅、离地 1.6 m、标准折射、今天。',
};
export const TOOLS = [
  {
    name: 'solve',
    title: '推算机位与时间',
    description: '在本机运行 Tamatamatori 的推算（与网页同一求解器）。返回 tamatamatori.solve-result：每个结果的日期与时段（两个地面点时与时间无关）、机位坐标、朝向、离地面目标的方向与距离、偏差、天空与月亮，以及打开该机位试看的 #shot= 链接；另有被地形挡住、被筛掉等计数，数据来源与限制。需要联网读取 Mapterhorn 地形瓦片，长的搜索要十几秒。请求无效或不能搜索时返回原因。',
    inputSchema: {
      type: 'object',
      properties: {
        request: requestProperty,
        shot: shotProperty,
        maxResults: { type: 'integer', minimum: 1, maximum: 200, default: DEFAULT_MAX_RESULTS, description: '最多列出的结果数，缺省 20；其余只计数（truncated）。' },
      },
      required: ['request'],
    },
    annotations: { title: '推算机位与时间', readOnlyHint: true, openWorldHint: true },
  },
  {
    name: 'validate_request',
    title: '校验推算请求',
    description: '检查推算请求而不搜索，不联网。返回规范化后的请求与它的 #solve= 链接、请求描述、用到的缺省值、能否搜索（不能时说明原因）；请求无效时列出带字段路径的问题。',
    inputSchema: {
      type: 'object',
      properties: { request: requestProperty, shot: shotProperty },
      required: ['request'],
    },
    annotations: { title: '校验推算请求', readOnlyHint: true, openWorldHint: false },
  },
  {
    name: 'describe_format',
    title: '推算请求格式',
    description: '返回推算请求 v2 的说明（能求出什么、字段、固定方向天体与已接入地标的 id、示例），或机位格式的说明；schema 为 true 时返回 JSON Schema。',
    inputSchema: {
      type: 'object',
      properties: {
        format: { type: 'string', enum: ['solve', 'shot'], default: 'solve', description: 'solve：推算请求；shot：机位（试看链接的内容）。' },
        schema: { type: 'boolean', default: false, description: '为 true 时返回 JSON Schema，否则返回 Markdown 说明。' },
      },
    },
    annotations: { title: '推算请求格式', readOnlyHint: true, openWorldHint: false },
  },
];
