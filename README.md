# H5 + Express 项目

> Gitee 单仓、H5（Vue3 + Element Plus + Pinia + axios）+ Express（TypeScript + MySQL），前后端共用一份契约。
> 提供两套部署方案：**A** 前端 CloudBase 静态托管 + 后端阿里云 ECS；**B** 全 CloudBase。
> 流水线统一：Gitee Go、**手动触发**、**带缓存**。

## 一、目录

```text
h5-express-pj/
├── README.md
├── docs/
│   └── 全量接口API文档.md       # server 全量接口登记（每写好一个接口必须同步）
├── shared/                      # 契约（唯一源，无 package.json，靠别名引用）
│   └── src/
│       ├── types/api.ts         # ApiResponse<T>、PageResult<T>
│       ├── constants/error-code.ts
│       └── index.ts
├── h5/                          # Vue3 + Vite + Element Plus（端口 5173）
│   ├── src/
│   │   ├── api/http.ts         # axios 实例
│   │   ├── router/index.ts
│   │   └── views/HomePage.vue
│   ├── vite.config.ts
│   └── tsconfig.json
├── server/                      # Express 5 + TypeScript（端口 3000）
│   ├── src/
│   │   ├── app.ts              # createApp()，不 listen
│   │   ├── index.ts            # listen + SIGTERM
│   │   ├── config.ts           # Zod 校验环境变量
│   │   ├── middleware/request-id.ts
│   │   └── features/health/    # router → controller
│   ├── tsup.config.ts
│   └── tsconfig.json
└── .trae/rules/                 # 开发规则包（10 份文档，见「四、文档索引」）
```

## 二、快速启动

```bash
# 后端（端口 3000，提供 GET /api/health）
cd server
npm install
npm run dev

# 前端（端口 5173）
cd h5
npm install
npm run dev
```

验证：

```bash
# 后端健康检查
Invoke-RestMethod http://localhost:3000/api/health
# → { code: 0, msg: 'ok', data: { uptime } }

# 前端首页
Invoke-WebRequest http://localhost:5173
# → 200，含 Vue 挂载点
```

## 三、两套部署方案

| | 方案 A | 方案 B |
|---|---|---|
| 前端 | CloudBase 静态托管 | CloudBase 静态托管 |
| 后端 | 阿里云 ECS（Nginx + PM2） | CloudBase 云托管（容器） |
| 备案 | 必须 | 默认域名可测试 |
| 运维 | 自管服务器 | 平台托管 |
| 冷启动 | 无 | `min=0` 时有 |
| 适合 | 教学演示“真服务器” | 省运维、快速上线 |

代码完全共用，切换方案只改环境变量、Dockerfile、Nginx 配置与流水线。详见 [05-部署方案A](.trae/rules/05-部署方案A-CloudBase静态+阿里云ECS.md) / [06-部署方案B](.trae/rules/06-部署方案B-全CloudBase.md)。

## 四、文档索引

### 规则包（.trae/rules/）

| 文件 | 内容 |
|---|---|
| [01-技术架构](.trae/rules/01-技术架构.md) | 目录、契约策略、链路、环境变量、部署概览 |
| [02-开发规范](.trae/rules/02-开发规范.md) | 通用 + H5（移动端适配）+ 后端 + 错误码 + 门禁 |
| [03-AI协作规范](.trae/rules/03-AI协作规范.md) | 五步法、权限、契约与部署纪律、自检 |
| [04-AI提示词手册](.trae/rules/04-AI提示词手册.md) | 入口、读什么、10 个场景模板 |
| [05-部署方案A](.trae/rules/05-部署方案A-CloudBase静态+阿里云ECS.md) | ECS 初始化、发布、回滚、成本 |
| [06-部署方案B](.trae/rules/06-部署方案B-全CloudBase.md) | 镜像、云托管、冷启动、回滚 |
| [07-GiteeGo流水线](.trae/rules/07-GiteeGo流水线设计.md) | 手动触发、缓存键、冒烟、回滚 |
| [project_rules](.trae/rules/project_rules.md) | 始终生效的通用规则（契约 / 安全 / 类型 / 部署纪律） |
| [h5](.trae/rules/h5.md) | H5 端硬规则（Vue3 + Element Plus + Pinia + axios） |
| [server](.trae/rules/server.md) | 后端硬规则（Express 5 + MySQL + Zod） |

### 业务文档

| 文件 | 内容 |
|---|---|
| [全量接口API文档](docs/全量接口API文档.md) | server 全量接口登记（每写好一个接口必须同步） |

## 五、开发约定

1. **契约唯一源**：`shared/src/` 被两端通过 `@shared` 别名引用，不生成、不复制。改契约顺序：`shared` → `server` → `h5`。
2. **接口同步文档**：server 每写好一个接口，必须同步更新 [docs/全量接口API文档.md](docs/全量接口API文档.md)；未写文档的接口视为未完成。
3. **提交门禁**：`cd h5 && npm run lint && npm run typecheck && npm run test && npm run build`；`cd server && npm run lint && npm run typecheck && npm run test && npm run build`。
4. **Element Plus 移动端适配**：H5 用 Element Plus 必须做移动端适配，详见 [02-开发规范](.trae/rules/02-开发规范.md) §2.1。
5. **流水线手动触发**：push 不自动部署，避免误上线与浪费免费构建时长。

## 六、挂到 AI 工具

- **Trae**：`.trae/rules/project_rules.md` 设“始终生效”；`h5.md` / `server.md` 按目录挂范围。
- **Cursor**：`.cursor/rules/` 只写入口，指向 `.trae/rules/`。
- **通用聊天**：上传 `.trae/rules/project_rules.md` + 目标端规则 + [01-技术架构](.trae/rules/01-技术架构.md) §4。

## 七、环境变量

| 模块 | 变量 | 说明 |
|---|---|---|
| h5 | `VITE_API_BASE_URL` | 构建期注入，默认 `http://localhost:3000/api` |
| server | `PORT` | 默认 3000 |
| server | `DB_HOST` / `DB_PORT` / `DB_USER` / `DB_PASSWORD` / `DB_NAME` | MySQL 连接（骨架阶段未使用） |
| server | `JWT_SECRET` | ≥ 32 位 |
| server | `CORS_ORIGIN` | 逗号分隔白名单 |

只提交 `.env.example`；前端只允许 `VITE_` 前缀变量。
