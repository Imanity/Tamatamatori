# Tamatamatori

摄影规划 Web App。先在地图上选机位，再调整镜头、方向与时间，预览山体、建筑和天空的构图；也可以先指定想要的画面，反过来搜索拍摄机位与时刻。

**[在线使用](https://imanity.github.io/Tamatamatori/)** · [使用方法](#如何使用) · [本地运行](#本地运行) · [当前状况](#当前状况) · [项目文档](#项目文档)

无需注册即可使用在线版。预览基于地理与天文数据生成，用于判断构图关系，属于模拟画面。

界面支持**简体中文、English、日本語**，可在页头切换。首次按浏览器语言选择，手动选择会保存在当前浏览器；切换保留拍摄计划、机位名称与推算结果。

<!-- 工作区与推算截图于 2026-11-29 从当前 GitHub Pages 在线版截取。 -->
![桌面工作区：地图上的机位与拍摄方向、山体和水面预览、镜头参数与时间轴](docs/images/workspace.jpg)

## 主要功能

| 功能 | 可以做什么 |
| --- | --- |
| 地图与摄影相机 | 搜索地点、输入坐标、定位和放置机位；调整方位、俯仰、离地高度、焦距、传感器和横竖画幅，地图同步显示水平视场与方位线。 |
| 地面构图 | 预览真实高程生成的山体、静态水面、附近建筑体块和已收录的 21 处地标精模，查看地形与已加载建筑的遮挡。 |
| 时间与日月 | 拖动时间轴观察昼夜、暮光和月光变化；查看日月位置、角尺寸、月相、运行轨迹、黄金与蓝调时刻，以及日月食信息。 |
| 星空构图 | 亮星、金星与木星、88 星座、银河与银拱、15 个深空目标；支持目标搜索、一键朝向和未改机／Hα 天文改机的外观参考。 |
| 环境与天象 | 天气预报与云雨示意、当地光污染、流星雨辐射点与整晚数量估算、彗星及彗尾、ISS 与天宫轨迹、极光和潮汐信息。 |
| 构图推算 | 指定最多 4 个地面或天体目标在画面中的位置，按机位、日期、月相、天空条件和星空可见性搜索；可试看、检查机位、保存和导出日历。 |
| 机位管理 | 保存与切换拍摄计划，在地图上查看已保存机位，分享链接或分享码，导入／导出机位库，刷新后恢复上次工作状态。 |
| AI 与工具 | 本地版可通过 Codex 或 Claude Code 对话规划；另提供与网页共用求解器的命令行和 MCP 工具。 |

## 如何使用

### 1. 选择机位，调整构图

1. 打开[在线版](https://imanity.github.io/Tamatamatori/)，在地图上浏览目的地。搜索地点后点击“设为机位”，或点击“放置机位”后在地图上选点；也可在地图下方输入坐标。
2. 点击“定朝向”后在地图上选目标，拖动方向把手，或直接拖动预览调整方位与俯仰。平移、缩放、旋转地图只改变地图浏览状态。
3. 设置焦距、传感器、画幅比例和横竖幅。焦距范围为 **8—1000 mm**，离地高度为 **0.1—200 m**；预览滚轮或双指捏合也可调焦。
4. 设置日期、时间和显示时区，拖动时间轴看光线变化。点击事件刻度可跳到日出日落、暗夜或已开启图层的其他事件；开启夜空类图层后，时间轴按中午到次日中午显示。
5. 在右栏开启所需图层，或搜索天体、星座和地标并点击“朝向”。“显示详细数值”可展开精确读数，About 提供模型说明、数据来源与许可。

桌面可拖动地图和预览间的分隔条调整宽度，或点击“对调”。手机竖屏使用底部“预览 / 地图 / 相机 / 图层”标签，默认显示预览与时间轴。

### 2. 从想要的画面搜索机位与时间

点击页头“推算”。第一次可先试“钻石富士”“月亮落在塔尖”或“深空天体在山顶上方”模板，再修改条件：

1. **设目标**：添加地面点或天体，在预览中拖动目标标记，指定位置与容差。地面点可在地图上点选或选用已收录地标，高度按距地表或海拔填写；山顶可选择“对准看得见的山顶”。
2. **定范围**：机位可固定、限定在当前机位周围，或围绕地面目标搜索，最远支持 100 km；时间可固定或指定日期范围。固定机位时还可固定朝向。
3. **加筛选并搜索**：按需设置天空条件、月亮亮面、月亮在地平线下或星空可见性，然后点击“搜索”。
4. **挑选与试看**：查看按日期或夜间分组的结果、地图对齐线与地形剖面，点击“试看”；区间内可沿机位线调整时刻和位置。“返回推算前”恢复试看改动的字段。
5. **保存与导出**：满意后“存为机位”，或导出 `.ics` 日历、复制结果及推算请求链接。“检查机位（水面、建筑）”可进一步筛查候选位置。

一个地面点与一个天体通常得到随时刻变化的机位线；固定机位时得到可拍时段；两个天体可搜索相对构图；两个地面点可搜索与时间无关的机位。界面会说明当前组合是否可解，条件改变后需重新搜索。推算天体支持日月、银心、收录的有名亮星与深空目标。

![钻石富士推算：地图对齐线、太阳落在山顶的长焦试看画面，以及结果列表与地形剖面](docs/images/composition-search.jpg)

推算先按星历与地形搜索，天气不参与求解。水面与建筑检查为额外操作，建筑遮挡只检查视线前 2 km；结果仍需结合道路、开放时间与现场情况选择。详细规则见[构图约束搜索](docs/plan/composition-search.md)。

### 3. 保存、分享与迁移

页头“机位”菜单提供保存、另存、切换、重命名、分享和导入。一个机位包含位置、方向、镜头、时间、时区、图层与环境设置；天气、轨道等外部数据可能随更新变化。

- **分享机位**：复制 `#shot=` 链接或 `tmt1:` 分享码。接收者打开后先预览，确认才应用。
- **分享推算条件**：复制 `#solve=` 链接。接收者先确认条件，再在自己的浏览器中搜索。
- **备份和迁移**：使用“导出机位库 / 导入机位库”。导入先预览并合并，保留已有相同 id 的机位。在线版机位保存在当前浏览器，换浏览器或清除站点数据前应导出备份。

## 在线版与本地版

| | 在线版（GitHub Pages） | 本地版 |
| --- | --- | --- |
| 启动 | 直接打开网页 | `npm run local` |
| 摄影预览与构图推算 | 支持，在浏览器中计算 | 支持，在浏览器中计算；AI 调用的工具在本机后端计算 |
| 已保存机位 | 当前浏览器的 localStorage | 本机文件库 |
| 页面内 AI 对话 | 无 | 调用用户安装并登录的 Codex／Claude Code |
| 服务 | 纯静态前端，无本站后端 | 仅监听 `127.0.0.1` 的 Node 服务 |

两版均需要联网获取地图、高程及按需使用的天气等数据。本地运行不等于离线运行；未保存的工作状态与界面偏好仍保存在浏览器中。两版机位库通过导入／导出手动迁移。

## 本地运行

需要 **Node.js 22.18.0 或更新版本**及 npm。首次安装与启动：

```sh
git clone https://github.com/Imanity/Tamatamatori.git
cd Tamatamatori
npm ci
npm run local
```

打开 [http://127.0.0.1:8787/](http://127.0.0.1:8787/)，保持终端运行，按 Ctrl+C 关闭。`npm run local` 会先构建本地版到 `dist-local/`，再启动服务。可指定端口与数据目录：

```sh
npm run local -- --port 8788 --data-dir "D:/Tamatamatori-data"
```

默认数据目录：Windows 为 `%LOCALAPPDATA%/Tamatamatori/`；其他系统为 `$XDG_DATA_HOME/tamatamatori/`，未设置时为 `~/.local/share/tamatamatori/`。`shots.json` 保存机位，`shots.json.bak` 保留上次有效写入，`chats/` 保存对话。数据默认位于仓库外；后端故障时页面会报错，不会静默切换另一份浏览器机位库。

### 本地 AI 对话

先安装并登录需要的官方程序：Codex 使用 `codex login`，Claude Code 使用 `claude auth login`。启动本地版后，点击页头“对话”选择提供方，描述目标、日期、地点与镜头要求。无需使用 AI 也能完成其他摄影规划操作。

助手通过摄影工具读取当前计划、提出机位或运行同一套数值求解器。单机位可应用与保存，多个独立机位可选择后批量保存，区间结果可选点并载入地图和时间轴；候选经用户操作才应用或写入机位库。对话支持流式回复、停止和恢复。

![本地版摄影助手：Codex 返回月亮对准晴空塔的机位区间，可在区间内选点、应用或保存](docs/plan/chat-results-evidence/codex-intervals.jpg)

上图来自 2026-11-18 的 Codex 真实调用验收，展示区间结果交互。

- **兼容性**：Codex 需支持 `app-server` 与命名权限配置，已验收版本为 `0.169.0-alpha.11.1`。Claude Code 适配要求支持 `--restricted`（2.1.248+），原生链路尚未实测。
- **程序路径**：可用 `TMT_CODEX_PATH`、`TMT_CLAUDE_PATH` 指定可执行文件绝对路径；Windows 使用原生 `.exe`，不通过 shell 执行 `.cmd` 包装器。
- **登录与用量**：网页不索取账号密码或 API 密钥，官方程序沿用自己的登录和计费配置。ChatGPT 登录使用相应 Codex 计划额度；继承 API 配置时可能按 API 计费。对话与被使用的机位会发送给所选模型服务。

部署方式、工具权限与验收范围见[本地部署](docs/plan/local-deployment.md)。

## 命令行与 MCP

供脚本或 AI 助手调用，与网页共用构图求解器，需要在安装好依赖的仓库中运行。

从[推算请求格式](public/solve-format.md)复制一个 JSON 示例，保存为 `request.json`：

```sh
npm run solve -- request.json
npm run solve -- request.json --format markdown
```

也接受 `#solve=` 链接，或用 `-` 从标准输入读取。JSON 输出包含请求、采用的缺省值、结果与计数，每个结果附有 `#shot=` 试看链接。`--shot` 可提供当前计划，`--site` 可指定结果链接的站点。未提供计划时，缺省为 24 mm、全画幅、3:2 横幅、离地 1.6 m、标准折射和今天；时区取请求中的值，未指定则为 UTC。

MCP 服务器使用 stdio，提供三个工具：

| 工具 | 用途 |
| --- | --- |
| `describe_format` | 读取机位或推算请求说明、JSON Schema。 |
| `validate_request` | 校验请求并判断能否搜索，不联网。 |
| `solve` | 执行搜索，缺省返回前 20 个结果，另报总数；可用 `maxResults` 调整。 |

根目录 [`.mcp.json`](.mcp.json) 已登记仓库内的服务器。其他支持 stdio MCP 的客户端可采用以下配置，将路径改成实际仓库绝对路径：

```json
{
  "mcpServers": {
    "tamatamatori": {
      "command": "node",
      "args": [
        "--experimental-strip-types",
        "--disable-warning=ExperimentalWarning",
        "D:/Projects/Tamatamatori/scripts/mcp.mjs"
      ]
    }
  }
}
```

客户端应直接调用 `node`；`npm run mcp` 仅用于手动试运行，npm 的额外标准输出会干扰协议。命令行和 MCP 会联网读取地形，不读天气，也不执行水面与建筑检查。详见[推算工具](docs/plan/solver-tool.md)。

公开格式：[机位说明](public/shot-format.md) · [机位 Schema](public/shot.schema.json) · [推算说明](public/solve-format.md) · [推算 Schema](public/solve.schema.json) · [llms.txt](public/llms.txt)。推算请求当前为 v2，仍兼容 v1 链接；机位格式为 v1。

## 当前状况

截至 2026-11-29，核心摄影规划流程已实现，GitHub Pages 已上线；本地文件机位库、页面内聊天和命令行／MCP 求解器已接入。当前应用版本为 `0.1.0`。

- **已有验证**：地形、摄影相机、日月与星空经过自动数值检查和部分真实 Chrome GPU 场景核对。构图推算与钻石富士实拍及公开时刻做过对照，参考样本的时刻中位差约 1.1 分钟，适用范围见[实景对照记录](docs/plan/alignment-validation.md)。
- **AI 状态**：2026-11-18 已完成 Codex（ChatGPT 登录）的单机位、多独立机位、区间结果及原生会话恢复验收；Claude 仅完成协议替身检查，尚未完成真实登录与模型往返验收。见[本地部署验收](docs/plan/local-deployment.md#10-三类聊天结果与-codex-真实验收2026-11-18)。
- **自动检查**：最近一次功能验收记录为 542 项检查通过。CI 配置在 Node.js 22.18.0 与 24 上执行测试、Pages 子路径构建和本地构建；自动检查不代替真实浏览器画面验收。
- **尚未覆盖**：实体手机、Firefox 与 Safari 未完成系统验收；手机布局已有浏览器窄屏检查。模拟精度与各类数据的限制仍按对应验收文档保留。

使用时需要了解以下边界：

- **构图与成像**：天空、银河、深空、云雨和彗尾用于位置、结构与外观参考，不模拟具体相机的曝光、实测亮度或最终成片。
- **地形与遮挡**：高程基准尚未统一核定，近景与长焦细节受源数据分辨率限制。水面高度按地形近似，不显示真实水位、波纹或倒影；潮汐是独立读数。建筑加载范围有限，树木、缺失建筑与道路可达性不在完整遮挡判断内；超过 75 km 的地面点不在预览绘制范围内。
- **覆盖与时效**：地图和地形预览约限于南北纬 85.05°；光污染采用历史图集。天气受预报时段限制，空间站与彗星依赖已发布快照。CI 配置每 3 小时检查更新；网络失败会沿用有效数据，页面会提示过期或暂停状态。

## 开发与部署

技术栈为 **React + TypeScript + Vite + MapLibre GL JS + Astronomy Engine**，空间站轨道使用 satellite.js；本地版后端使用 Node.js。

```sh
npm run dev          # 静态前端开发，默认 http://127.0.0.1:5173/
npm test             # 自动检查
npm run build        # 类型、格式和地标一致性检查，构建纯前端到 dist/
npm run preview      # 预览静态构建
npm run build:local  # 构建本地前端到 dist-local/
npm run build:sites  # 构建 Sites 静态前端到 dist/，读取 CI 已发布的公开天体快照
```

已构建本地版可用 `node --experimental-strip-types server/local.mjs` 直接启动。`npm run dev` 用于静态前端调试；文件机位库和页面聊天使用 `npm run local`。

源码按职责分层：`src/domain/` 为数值与业务模型，`src/io/` 为数据读取，`src/render/` 为渲染，`src/ui/` 为 React 界面；`server/` 为本地服务，`scripts/` 为数据与工具脚本，`tests/` 为自动检查。结构说明见[代码整理记录](docs/plan/code-structure.md)。

三语词典位于 `src/data/locales/`。新增文案同步补齐中文、英语和日语的词条及占位符，目录名称修改后运行 `npm run locales` 更新搜索别名；`npm run locales:verify` 在构建时检查三语一致性和别名漂移。用户名称、聊天原文、JSON 字段与原始版权文本保持原文，详见[三语界面](docs/plan/i18n.md)。

MapLibre 固定为 6.16.0，`npm ci` 自动应用本项目的地形与空间投影补丁，开发与构建时再次校验。升级 SDK 需同步验证补丁。可参考 [`.env.example`](.env.example) 替换兼容的地图、高程和水体数据源；`VITE_` 配置会公开到浏览器，不应放保密凭据。

GitHub Pages 仅发布 `dist/`，不发布本地后端、聊天或文件机位库。当前仓库推送 `main` 后，在 CI 通过且仓库变量 `PAGES_ENABLED=true` 时自动部署。自行部署到仓库子路径时可使用：

```sh
npm run build -- --base /Tamatamatori/
```

完整流程见 [GitHub Actions 配置](.github/workflows/ci.yml)。

2026-12-08 按 [Sites 部署计划](docs/plan/sites-deployment.md) 已发布 [私有 Sites 版本](https://tamatamatori.rifeelf16.chatgpt.site)，当前仅所有者可访问，GitHub Pages 和本地版继续保留。`npm run build:sites` 将相同 React 前端构建到 `dist/client`，将远程求解 MCP 的 Worker 构建到 `dist/server`；身份与 MCP 能力在 [`.openai/hosting.json`](.openai/hosting.json) 声明。源码通过 Sites 提供的独立仓库与发布工作流同步，不改写 GitHub `origin`。2026-12-09 已接入 ChatGPT 登录及按账号隔离的 D1 云端机位库；Pages 继续浏览器存储，本地版继续文件库。

Sites 的空间站和彗星读取 GitHub CI 已发布到 Pages 的公开快照，沿用原有每 3 小时检查、有效数据保护和数据源报警，不重复访问上游；数据更新无需重新发布 Sites。`.github/workflows/sites-feeds.yml` 在原 CI 完成后检查私有 Sites 配置、数据可读性与跨域头，失败开 Issue、恢复关闭。需要仓库变量 `SITES_ENABLED=true`、`TMT_SITES_URL` 及 Secret `TMT_SITES_ACCESS_TOKEN`；凭据不得写入源文件或 `VITE_` 配置。

在 ChatGPT 的新对话中选择 Sites 自动生成的 Tamatamatori 插件，即可使用 `describe_format`、`validate_request`、`solve`，无需本机 Node 服务。网页端推算和手机端读取云端机位已由用户实际调用成功；手机完整推算待验。日期搜索每轮最多 7 个拍摄日，按 `continuation` 续查；`truncated` 单独标记本轮结果数量截断。`results[].link`（`#shot=`）预览具体机位，`requestLink`（`#solve=`）载入条件后重新搜索，两者都不等于已存入云端数据库。MCP 使用平台插件的 OAuth 调用权限，数据监测服务凭据不能代替它。完整验收与限制见部署计划。

本站账号菜单使用 ChatGPT 登录与退出。网页和插件的 `list_shots`、`save_shot`、`rename_shot`、`delete_shot` 共用本人云端机位库，最多 200 条／1 MB；更新要求最新 revision，冲突需重新读取。旧 Sites 浏览器机位可在机位菜单选择“合并此浏览器的机位”，先预览再确认，按 id 去重且保留原库；Pages／本地版也可导出整库再导入。云端故障明确报错，不切换另一份库。站点当前仍仅所有者可访问。

## 数据来源与许可

底图与建筑来自 OpenFreeMap／OpenStreetMap，高程来自 Mapterhorn，天气与潮汐来自 Open-Meteo，光污染来自 World Atlas 2015；星表、银河、深空影像、地标模型及其他天象资料各有独立来源与许可。

**部分数据、模型和免费服务仅限非商业用途**，包括现用光污染图集、COBS 彗星衍生数据、部分地标模型与 Open-Meteo 免费服务。再分发或更换数据源时需遵守相应许可、署名和服务条件。

完整作者、许可、修改说明与衍生资源下载位于应用 About 和[第三方许可清单](THIRD_PARTY_NOTICES.md)。

## 项目文档

| 入口 | 内容 |
| --- | --- |
| [全局规划](docs/plan/overview.md) · [全局设计](docs/design/overview.md) · [全局架构](docs/architecture/overview.md) | 项目目标、工作区交互与技术约定。 |
| [构图约束搜索](docs/plan/composition-search.md) · [推算工具](docs/plan/solver-tool.md) | 搜索规则、实现、命令行与 MCP。 |
| [本地部署](docs/plan/local-deployment.md) · [机位保存与分享](docs/plan/shot-presets.md) | 两种部署方式、AI 链路、数据存储与迁移。 |
| [地形验收](docs/plan/terrain-validation.md) · [相机校准](docs/plan/camera-calibration.md) · [推算实景对照](docs/plan/alignment-validation.md) | 数值检查、真实画面证据与精度边界。 |
| [地标制作流程](docs/plan/landmark-pipeline.md) · [地标批量验收](docs/plan/landmark-batch.md) | 模型配方、来源核查、构建校验与画面验收。 |
| [整体评估与后续方向](docs/plan/review.md) · [协作规则](AGENTS.md) | 已记录的改进方向与项目维护约定。 |
