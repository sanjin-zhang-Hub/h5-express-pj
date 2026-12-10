# 跨机使用与快速启动指南（Windows / macOS / Linux）

本项目已按跨平台便携标准配置：无硬编码路径、无系统特定依赖，发送给他人后解压即可在任意电脑运行。

## 1. 环境要求

- **Node.js 22 LTS**（推荐 `v22.x`，官网下载：https://nodejs.org/）
- 安装完成后可在终端确认：`node -v` 与 `npm -v` 均有输出。

## 2. 配置密钥（仅需 1 分钟）

1. 复制 `server/.env.example` 为 `server/.env`（Windows 可直接复制重命名，macOS/Linux 执行 `cp server/.env.example server/.env`）。
2. 打开 `server/.env`，按需填入 API Key：
   - **必填（核心聊天与 Agent）**：`DEEPSEEK_API_KEY=sk-你的Key`
   - **选填（实验三 · 实时天气）**：`SENIVERSE_API_KEY=`（心知天气免费 Key）
   - **选填（实验四 · 全网搜索，二选一）**：`BOCHA_API_KEY=` 或 `TAVILY_API_KEY=`
   - **选填（实验五 · RAG 向量化）**：`SILICONFLOW_API_KEY=`（硅基流动免费 Key，用于 `BAAI/bge-m3`）
   - **离线体验模式**：如果暂时没有 DeepSeek Key，可将 `CHAT_MOCK=true`，即可在无网络/无 Key 环境下体验 SSE 流式输出、日期、计算器与本地知识库检索。

> 安全提示：`.env` 已在 `.gitignore` 中排除，发送项目给别人前请**不要**附带自己的 `.env` 文件，只发送 `.env.example` 即可。

## 3. 一键启动

- **Windows 用户**：直接双击根目录的 `start-windows.bat`
- **macOS / Linux 用户**：在终端运行 `bash start-mac-linux.sh`

或手动在两个终端分别启动：

```bash
# 终端 1：启动后端（端口 3000）
cd server
npm install
npm run dev

# 终端 2：启动前端（端口 5173）
cd h5
npm install
npm run dev
```

启动后浏览器打开：**http://localhost:5173**

## 4. 实验五 RAG 知识库说明（零依赖自动降级）

知识库文档位于 `server/docs/knowledge/`（内置 4 份 Markdown 文档：`项目部署方案.md`、`差旅报销标准.md`、`服务器运维常用命令.md`、`校园网络使用手册.md`）。

检索器会自动按以下优先级运行，确保在他人电脑上无需 Docker 也能使用：
1. 若配置了 `SILICONFLOW_API_KEY` 且本机已启动 Chroma（`http://localhost:8000`）：先执行 `cd server && npm run rag:ingest` 建库，对话时走 Chroma 向量检索。
2. 若配置了 `SILICONFLOW_API_KEY` 但未启动 Chroma：自动降级为内存 `BAAI/bge-m3` 语义向量检索。
3. 若均未配置：自动降级为本地切片关键词检索，仍会返回带 `来源：xxx.md` 的文档片段。

## 5. 验证与门禁命令

```bash
cd server && npm run lint && npm run typecheck && npm run test && npm run build
cd h5     && npm run lint && npm run typecheck && npm run test && npm run build
```
