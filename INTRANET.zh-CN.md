# Langfuse 内网离线部署指南（简体中文）

本文对应本地仓库 `feature/i18n-kubernetes` 分支：已将上游 `langfuse/langfuse` 最新 `main`（4.101.0，`8c2cdc7bf`）合并进来，并保留中文化、`LANGFUSE_OFFLINE_MODE` 离线开关与内网模型配置。部署前请按实际内网地址替换 `<...>`。

## 1. 快速开始（Docker Compose）

1. 复制并填写环境变量：

   ```bash
   cp .env.intranet.example .env
   # 修改所有 <...>：访问地址、数据库/MinIO 密码、内网模型地址与 Key
   ```

2. 在能访问公共镜像源/构建源的构建机上构建本仓库镜像（内网运行不需要公网）：

   ```bash
   # 使用仓库 docker-compose.build.yml（包含 web / worker / ai-gateway 构建）；
   # 若内网不能访问 Docker Hub / GHCR / Red Hat registry，请先在构建机镜像并 save 基础镜像。
   docker compose -f docker-compose.build.yml build
   docker save <构建出的 web/worker 镜像> | gzip > langfuse-images.tar.gz
   ```

   `.env` 中的 `LANGFUSE_OFFLINE_MODE` 会作为 web 镜像的 build arg 传入，
   用于在构建期收紧 CSP，阻止浏览器加载外部图片/媒体。

   把镜像导入内网后，用 `docker-compose.yml` 启动（镜像名/tag 按实际推送结果设置 `LANGFUSE_IMAGE_TAG` 或改 compose 文件）：

   ```bash
   docker load < langfuse-images.tar.gz
   docker compose -f docker-compose.yml up -d --wait
   curl http://127.0.0.1:3000/api/public/health
   ```

3. 浏览器访问 `NEXTAUTH_URL`。首次可注册管理员，或在 `.env` 中填 `LANGFUSE_INIT_*` 自动初始化组织/项目/管理员。

> 若只使用仓库自带的 `deploy/kubernetes` 清单：它们是初版示例（缺少 ClickHouse/对象存储/完整密钥字段），请先参考 `deploy/kubernetes/README.md` 补齐后再上生产；本指南的 compose 路径是本次实际验证过的路径。

## 2. 内网屏蔽了哪些能力

设置 `LANGFUSE_OFFLINE_MODE=true`（见 `.env.intranet.example`）后，代码会显式关闭以下主动联网行为：

| 能力 | 处理 |
| --- | --- |
| PostHog 服务端匿名遥测（含未配置时默认回退 key） | `ServerPosthog` 不构造、不发送；`TELEMETRY_ENABLED=false` 同时关闭 telemetry 定时任务 |
| PostHog 浏览器分析 | 不设置 `NEXT_PUBLIC_POSTHOG_KEY/HOST` 即不初始化（模板已留空） |
| Sentry 错误上报 | 不设置 `NEXT_PUBLIC_SENTRY_DSN` / `SENTRY_AUTH_TOKEN` 即不上报、不上传 sourcemap |
| 更新检查 `https://langfuse.com/api/latest-releases` | `checkUpdate` 直接返回 `null`，不发起请求 |
| Web 的 OTLP/dd-trace 导出器 | 跳过 `observability.config` 的 `dd.init` / `NodeSDK.start()`，不会向 `localhost:4318` 或 Datadog 发数据 |
| Worker 的 OTLP/dd-trace 导出器 | 跳过 `dd.init` / `sdk.start()` |
| 侧栏 Cloud 营销通知（含 `img.shields.io` 星级图） | 自托管模式（未设置 `NEXT_PUBLIC_LANGFUSE_CLOUD_REGION`）不显示，避免加载外部图片 |
| 首次使用页的 `static.langfuse.com` 教程视频 | 自托管模式不渲染 `<video>`，不请求外部媒体 |
| 页面中的外部图片 / 媒体（例如用户头像、Markdown 图片） | 离线模式的 CSP 将 `img-src`/`media-src` 收紧为同源 + 本地/已配置对象存储，外部媒体在浏览器侧被拦截（`net::ERR_BLOCKED_BY_CSP`） |
| “预约通话”外部 CTA | 自托管模式隐藏（Cloud 仍保留原有逻辑） |
| 云区域 / 云状态 / 升级套餐 / Pylon 支持等 Cloud 功能 | 不设置 `NEXT_PUBLIC_LANGFUSE_CLOUD_REGION`，上游代码自动隐藏/跳过（`cloudStatus` 直接返回 null） |
| Next.js 自身构建遥测 | Dockerfile 已内置 `NEXT_TELEMETRY_DISABLED=1`；`.env.intranet.example` 也设置 |

**仍可能产生出站访问、需按内网策略配置或避免配置的能力：**

- **外部 LLM 提供商 / AI Gateway 上游**：配置 `LANGFUSE_LLM_CONNECTION_ALLOWED_HOSTS=<内网模型域名>` 后，所有 LLM 出站请求都会做正向白名单校验；未列入的主机（如 api.openai.com、api.anthropic.com）会被拒绝。私网域名/IP 还需要 `LANGFUSE_LLM_CONNECTION_WHITELISTED_HOST` 或 `..._WHITELISTED_IPS` 放行 SSRF 校验。
- **Webhook / 自动化**：设置 `LANGFUSE_WEBHOOK_ALLOWED_HOSTS` 只允许内网地址（也可用 `LANGFUSE_OUTBOUND_BLOCKED_IP_SEGMENTS` 配合出口防火墙）。
- **对象存储 / 外部媒体**：分别有 `LANGFUSE_BLOB_STORAGE_ENDPOINT_ALLOWED_HOSTS`、`LANGFUSE_EXTERNAL_MEDIA_STORAGE_ENDPOINT_ALLOWED_HOSTS` 及其 `*_WHITELISTED_HOST`。
- **SSO OIDC discovery**：`LANGFUSE_SSO_DISCOVERY_WHITELISTED_HOST` 放行内网 IdP；不配置 SSO 就不会调用。
- **文档/社区外链**：页面里的 `langfuse.com/docs`、GitHub、Cal.com 链接只有用户点击才打开，不会自动请求；离线点击会失败，可忽略或用内网门户替换。
- **用户自行配置的第三方集成**（PostHog/Mixpanel 导出、Slack/邮件/远程实验 webhook、代码评估外部队列等）：不配置就不生效；如要强约束，请在网络出口层再封禁公网，仅放行内网模型与内网对象存储。
- **AI Gateway / LLM 连接测试** 等用户主动操作的功能，默认不启用；一旦配置就会按白名单校验。

## 3. 接入内网 AI 模型

### 3.1 Halo 助手 / Ask AI（实例级模型，推荐先配这个）

同时作用于 web 与 worker，必须在两边都设置（compose 已透传这些环境变量）：

```dotenv
LANGFUSE_IN_APP_AGENT_ENABLED=true
LANGFUSE_AI_PROVIDER=openai
LANGFUSE_AI_MODEL=<内网模型名>
LANGFUSE_AI_SMALL_MODEL=<内网小模型名，可留空>
LANGFUSE_AI_API_KEY=<内网模型 API Key>
LANGFUSE_AI_BASE_URL=http://llm.intranet.example.com:8000/v1
LANGFUSE_AI_USE_RESPONSES_API=false
# 可选：LANGFUSE_AI_EXTRA_HEADERS={"X-Internal-Token":"..."}
```

- 要求模型提供 **OpenAI 兼容 Chat Completions**（或实现 `/v1/responses` 并把 `LANGFUSE_AI_USE_RESPONSES_API=true`）；`LANGFUSE_AI_BASE_URL` 必须带 `/v1`。
- Halo 是 Agent 运行时，会使用工具调用/流式输出；请选择支持 **tool/function calling** 的内网模型。模型不支持工具调用时，Halo 对话/技能能力会不可用或报错。
- 如果内网模型是私网地址，必须同时加白名单：
  ```dotenv
  LANGFUSE_LLM_CONNECTION_WHITELISTED_HOST=llm.intranet.example.com
  LANGFUSE_LLM_CONNECTION_ALLOWED_HOSTS=llm.intranet.example.com
  # 或 IP：LANGFUSE_LLM_CONNECTION_WHITELISTED_IPS=10.0.0.10
  ```
  否则会被 SSRF/正向白名单拦下。
- Halo 运行在 **worker** 中；`docker compose` 需要同时启动 `langfuse-worker`（本仓库的 `docker-compose.yml` 默认包含）。本次本地开发验证只启动了 web，未启动 worker（缺 Rust native 构建），因此实际 Halo 调用模型需要完整 compose 环境。基础 Halo 对话/技能读写不强制要求 sandbox provider；只有需要沙箱代码执行的工具才需要 `LANGFUSE_IN_APP_AGENT_SANDBOX_PROVIDER`（生产上游为 AWS Lambda MicroVM，内网通常不要启用）。

> 上游的“Langfuse Cloud AI features”（组织里的 `AI Features` 托管功能）在自托管下返回不可用（`self-hosted`）。自托管可使用上面 `LANGFUSE_AI_*` 配置的 **Halo 助手 / Ask AI**，以及下面用于 Playground / 评估器的 **LLM Connections**。

### 3.2 Playground / LLM-as-a-judge / 评估器（项目级 LLM 连接）

在项目/组织设置里新增 **LLM Connection**：

- Provider 选 `OpenAI`（或 OpenAI 兼容适配器，具体 UI 名称随上游变化）；
- Base URL 填内网网关地址（如 `http://llm.intranet.example.com:8000/v1`）；
- API Key 填内网 Key；如果网关不支持 `/models` 自动发现，用手工添加自定义模型名；
- 同样需要 `LANGFUSE_LLM_CONNECTION_WHITELISTED_HOST` / `..._IPS` + `LANGFUSE_LLM_CONNECTION_ALLOWED_HOSTS` 放行。

### 3.3 AI Gateway（可选）

AI Gateway 是可选的内部路由层（`docker-compose.yml` 的 `langfuse-ai-gateway` 服务）。不配置 `LANGFUSE_AI_GATEWAY_SERVICE_KEY` / `LANGFUSE_AI_GATEWAY_JWT_PRIVATE_KEY` 时它保持未配置/不可用，不会影响其它功能。如要启用，把内网模型作为上游 Provider，并同样受 `LANGFUSE_LLM_CONNECTION_ALLOWED_HOSTS` 约束；外部 Provider 会被白名单拒绝。

## 4. Skills（技能）怎么用、和模型什么关系

**Skills 本身不是模型，也不由 Langfuse 后端调用模型执行。** 一个 Skill 是带版本的项目资产目录，核心是 `SKILL.md`（frontmatter + 指令）和可选的资源/脚本文件。它由“消费方 Agent”加载后作为上下文/流程说明使用。

### 4.1 在 Langfuse 里创建/管理 Skill

- 项目菜单 → **技能 / Skills** → **新建技能**：直接编辑 `SKILL.md` 和文件；也可以上传现有技能文件/压缩包或从本地仓库导入；
- 每次保存生成不可变版本，可打标签（如 `production`、`latest`）和 tags；可比较版本、回滚、删除；
- 页面上的“安装/快速开始”会给出给外部编码 Agent 的命令或 SDK 示例。

### 4.2 给外部 Agent 使用（Claude Code、Cursor、内网自研 Agent 等）

1. 在 Langfuse 的 Skills 页面复制安装命令，形如：
   ```bash
   langfuse skills install <skill-name> --label=production --directory=.agents/skills
   # 或按 tag 批量/指定版本
   ```
   CLI 是 `@langfuse/cli`；内网无法访问 npm 时，请提前把该 CLI 及其依赖放进内网 npm 镜像/离线包。CLI 需配置 Langfuse 内网 Host 和项目 API Key。
2. 也可以不走 CLI：通过 **REST API**（`GET /api/public/skills`、`GET /api/public/skills/{skillName}` 等）或 **MCP** `/api/public/mcp` 的只读工具 `listSkills` / `getSkill` / `loadSkill` / `loadSkillResource` 拉取同一份技能内容；Python/JS SDK 也提供 `langfuse.api.skills.get(...)`。
3. 你的 Agent 使用 **它自己的模型** 加载并遵循技能——内网模型只要支持 Agent 所需的上下文长度/工具调用即可；Skills 与具体模型供应商无关。
4. 想在看板里看到“技能使用/关联追踪”：需要在 Agent 的 SDK/OTel 属性中上报 `skills_available` / `skills_loaded` 等信息（Quick Start 里有 `propagateAttributes` 示例）；仅安装或上传 Skill 不算使用记录。

### 4.3 让 Halo 助手使用 Skills（内网模型）

- 开启 `LANGFUSE_IN_APP_AGENT_ENABLED=true` 并配置第 3.1 节 `LANGFUSE_AI_*` 后，Halo 自带仓库打包的 Halo 技能（`@repo/langfuse-skills` 的 `LANGFUSE_HALO_SKILLS`，例如 `langfuse`、`reports`）。这是内置的，不需要访问外网。
- Halo 还可以加载“托管的 AI-features 项目技能”：设置 `LANGFUSE_IN_APP_AGENT_SKILLS_TAG=<tag>`，并配置 `LANGFUSE_AI_FEATURES_HOST`、`LANGFUSE_AI_FEATURES_PUBLIC_KEY`、`LANGFUSE_AI_FEATURES_SECRET_KEY` 指向一个 Langfuse 项目（通常为独立 AI-features 项目），把目标 Skills 打上该 tag；获取失败会回退到仓库自带技能。若不做这层配置，Halo 只看到内置技能。
- Halo 在 worker 内用 `LANGFUSE_AI_*` 实例模型，通过 Mastra Skills 工具按需读取 `SKILL.md` / references，再回答或执行符合权限的 Langfuse 操作（例如创建/改进 Skill、操作 prompt 等）。因此内网模型必须支持 **工具调用** 与足够的上下文长度。
- 不需要公网模型；Skills 的拉取/推理都走内网 Langfuse 与内网模型。

## 5. 本次验证范围

- 合并上游 `8c2cdc7bf`（4.101.0）后重新安装依赖、生成 Prisma client、应用 Postgres/ClickHouse 迁移、构建 shared/ee 并启动 Web 成功；
- `pnpm --filter web run build` 生产构建通过（包含 Next.js 编译与 OTel ingestion worker 构建）；
- `pnpm --filter web run typecheck`、`pnpm --filter worker run typecheck`、`pnpm --filter @langfuse/shared run typecheck` 均通过；
- `ServerPosthog` 单元测试 6 passed；导航过滤 + i18n 客户端测试 19 passed；
- 合并后重新补译 39 条上游新 UI 文案，字典达到 637 条；中文化 Playwright 验证 42 项通过；
- `LANGFUSE_OFFLINE_MODE=true` 下 Playwright 验证 10 项通过：`checkUpdate` 返回 null、无公网遥测/统计请求、外部头像请求被 CSP 在浏览器侧拦截、Cloud CTA 隐藏；
- 当前本地未提供实际内网模型地址，所以未对 Halo 做真实推理调用（`LANGFUSE_AI_*` 的模型配置路径已按上游源码核对）。
