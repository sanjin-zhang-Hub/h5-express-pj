# H5 + Express 项目骨架生成 - 产品需求文档

## Overview
- **Summary**: 在当前纯文档规则包仓库的基础上，从零生成最小可运行的项目骨架，包含 `shared/`（契约）、`h5/`（Vue3 + Element Plus）、`server/`（Express 5）三个模块，到能启动、`/api/health` 通、H5 能打开首页为止。
- **Purpose**: 让规则包从"文档"变成"可启动的项目"，为后续业务功能开发提供底座。
- **Target Users**: 本项目的开发者（教师 / 学生 / AI 协作）。

## Goals
- G1: 三个模块（shared / h5 / server）各自独立、可分别构建。
- G2: 契约唯一源在 `shared/src`，两端通过 `@shared` 别名引用，不复制。
- G3: server 启动后 `GET /api/health` 返回 200 且 `{ code: 0 }`。
- G4: h5 `npm run dev` 能启动 Vite dev server（5173 端口）并渲染一个首页。
- G5: 两端 `npm run typecheck` 均通过。
- G6: 严格遵守规则包的技术栈版本与目录约定（见 .trae/rules/01 §3、§4、§5）。

## Non-Goals
- NG1: 不写任何业务功能（无 item / user / login 等域）。
- NG2: 不配置部署方案（不写 Dockerfile、Nginx 配置、Gitee Go YAML）。
- NG3: 不创建 `.workflow/` 流水线文件。
- NG4: 不连接真实 MySQL（server 不初始化连接池，或仅在 db.ts 中预留但不调用）。
- NG5: 不处理 Node 版本切换（本机 v24，规则要求 Node 22；记录偏差但不主动降级）。
- NG6: 不提交代码到 Git（不执行 git add / commit / push）。

## Background & Context
- 当前仓库只有文档（README.md + .trae/rules/ 下 10 个 md），无任何代码。
- 规则包明确了目录结构（01 §3）、契约策略（01 §4）、两模块要点（01 §5）、环境变量（01 §7）、脚本与端口（01 §8）。
- 04 §5.1 的提示词模板定义了骨架生成的验收口径："不写业务功能，只到能启动、/api/health 通"。
- 本机 Node v24.21.0 / npm 11.19.0，与规则要求的 Node 22 LTS 有偏差。

## Functional Requirements
- **FR-1**: `shared/src/` 下存在 `types/api.ts`（定义 `ApiResponse<T>`、`PageResult<T>`）、`constants/error-code.ts`（定义 `ErrorCode` 常量）、`index.ts`（统一导出）；无框架依赖。
- **FR-2**: `shared/src/` 无 `package.json`（按规则 01 §8，shared 靠别名直接引用源码，不独立安装）。
- **FR-3**: `h5/` 是一个可用 Vite + Vue3 + TypeScript 创建的项目，`vite.config.ts` 配置 `@shared` 别名指向 `../shared/src`，`tsconfig.json` 配置对应 `paths`。
- **FR-4**: `h5/` 按需引入 Element Plus（`unplugin-vue-components` + `ElementPlusResolver`），不整包引入。
- **FR-5**: `h5/src/api/http.ts` 导出一个 axios 实例，配置 baseURL（读 `VITE_API_BASE_URL`）、超时、响应拦截（`code !== 0` 抛错、401 处理）。
- **FR-6**: `h5/` 首页是一个简单的 Vue 页面，路由懒加载、history 模式。
- **FR-7**: `server/` 是一个 Express 5 + TypeScript 项目，`app.ts` 创建并导出 Express 实例（不 listen），`index.ts` 调用 `app.listen()` 并处理 `SIGTERM`。
- **FR-8**: `server/` 提供 `GET /api/health` 端点，返回 `{ code: 0, msg: 'ok', data: { uptime } }`，不鉴权、不查库。
- **FR-9**: `server/` 的 `tsconfig.json` 配置 `@shared` paths；构建用 tsup 并配置 alias。
- **FR-10**: 两模块各自有 `package.json`，脚本包含 `dev` / `typecheck` / `build`；h5 另含 `lint` / `test`，server 另含 `lint` / `test` / `start`。
- **FR-11**: 根目录不创建 `package.json`（按规则 01 §1，不建根级依赖）。

## Non-Functional Requirements
- **NFR-1**: 两端 TypeScript `strict: true`，禁止 `any` / `@ts-ignore` / `@ts-nocheck`。
- **NFR-2**: server 端口读 `process.env.PORT`，默认 3000。
- **NFR-3**: h5 dev server 端口 5173。
- **NFR-4**: 所有外部输入经 Zod（骨架阶段暂无外部输入，仅预留 schema 文件结构）。
- **NFR-5**: 无状态、无本地写盘、无 `setInterval`。
- **NFR-6**: pino 日志在 server 中引入（health 端点打一条请求日志）。

## Constraints
- **Technical**:
  - Node 运行时（本机 v24.21.0，规则要求 22 LTS，存在偏差）。
  - npm 包管理，两模块各自安装，不建 workspace。
  - Windows 环境（PowerShell，路径用反斜杠）。
- **Business**:
  - 不新增规则包未列出的依赖（01 §2 技术栈表已列出全部允许的库）。
  - 不修改 .trae/rules/ 下的任何文档。
- **Dependencies**:
  - npm registry 可访问（安装依赖时需要网络）。

## Assumptions
- ASM-1: 本机 npm 能正常安装依赖（网络畅通）。
- ASM-2: Node v24 能兼容规则要求的依赖版本（Express 5、Vite 7、Vue 3.5 等）；如有不兼容，记录并降级到兼容版本。
- ASM-3: 用户接受"最小可运行骨架"不含业务功能。

## Acceptance Criteria

### AC-1: shared 契约模块可用
- **Type**: `rule`
- **Given**: 仓库根目录下存在 `shared/src/` 目录
- **When**: 检查 `shared/src/types/api.ts`、`shared/src/constants/error-code.ts`、`shared/src/index.ts` 三个文件
- **Then**: 三个文件都存在，且 `ApiResponse<T>`、`PageResult<T>`、`ErrorCode` 有导出
- **Pass Condition**: 文件存在且导出符号正确
- **Evidence**: `shared/src/index.ts` 内容 + h5/server 端能 import 通过 typecheck

### AC-2: h5 可启动并渲染首页
- **Type**: `rule`
- **Given**: `h5/` 目录完成 `npm install`
- **When**: 执行 `npm run dev` 并访问 `http://localhost:5173`
- **Then**: Vite dev server 启动，首页返回 200 且包含 Vue 挂载点
- **Pass Condition**: dev server 启动无报错，页面可访问
- **Evidence**: 启动日志 + 页面 HTML 输出

### AC-3: h5 typecheck 通过
- **Type**: `rule`
- **Given**: `h5/` 目录完成 `npm install`
- **When**: 执行 `npm run typecheck`
- **Then**: 命令退出码 0，无类型错误
- **Pass Condition**: 退出码 0
- **Evidence**: 命令输出

### AC-4: server health 端点可用
- **Type**: `rule`
- **Given**: `server/` 目录完成 `npm install` 并 `npm run build`
- **When**: 执行 `npm start` 后 `curl http://localhost:3000/api/health`
- **Then**: 返回 200，响应体含 `{ code: 0, msg: 'ok' }`
- **Pass Condition**: HTTP 200 且 `code === 0`
- **Evidence**: curl 输出

### AC-5: server typecheck 通过
- **Type**: `rule`
- **Given**: `server/` 目录完成 `npm install`
- **When**: 执行 `npm run typecheck`
- **Then**: 命令退出码 0
- **Pass Condition**: 退出码 0
- **Evidence**: 命令输出

### AC-6: @shared 别名两端可用
- **Type**: `rule`
- **Given**: h5 和 server 均已 typecheck 通过
- **When**: 检查两端是否都有从 `@shared/...` import 的代码
- **Then**: h5 的 api/http.ts 或首页引用 `@shared` 类型；server 的 health 路由引用 `@shared` 的 `ApiResponse`
- **Pass Condition**: 两端 typecheck 均能解析 `@shared` 路径
- **Evidence**: typecheck 输出 + 源码 grep `@shared`

### AC-7: 目录结构符合规则
- **Type**: `rule`
- **Given**: 仓库根目录
- **When**: 列出顶层目录
- **Then**: 存在 `shared/`、`h5/`、`server/` 三个目录；不存在根级 `package.json`；`shared/` 内无 `package.json`
- **Pass Condition**: 目录结构与 01 §3 一致
- **Evidence**: `Get-ChildItem` 输出

### AC-8: 依赖范围合规
- **Type**: `rule`
- **Given**: 两模块的 `package.json`
- **When**: 检查依赖列表
- **Then**: 所有依赖都在 01 §2 技术栈表列出的范围内，无额外依赖
- **Pass Condition**: 无未授权依赖
- **Evidence**: package.json 内容

### AC-9: 文档未被修改
- **Type**: `rule`
- **Given**: `.trae/rules/` 和 `README.md`
- **When**: 对比生成骨架前后
- **Then**: 文档文件无任何改动
- **Pass Condition**: git diff 为空（或文件内容哈希一致）
- **Evidence**: 文件读取对比

## Open Questions
- [ ] Node v24 与 Express 5 / Vite 7 的兼容性是否需要在安装时实测？
- [ ] h5 的首页放什么内容？（建议：一个最简的 Vue 组件 + 一句"骨架已就绪"，不做业务 UI）
