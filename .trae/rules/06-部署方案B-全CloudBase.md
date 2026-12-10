# 部署方案 B：全 CloudBase

> 前端静态托管 + 后端云托管（容器），一套控制台完成发布。
> 适用于：想省运维、课程演示、没有 ECS 或不想备案临时域名。
> 另一套方案见 [05-部署方案A](./05-部署方案A-CloudBase静态+阿里云ECS.md)；流水线见 [07-GiteeGo流水线](./07-GiteeGo流水线设计.md)。

---

## 1. 拓扑

```text
浏览器 / H5
   │ HTTPS
   ├──→ CloudBase 静态托管（h5/dist，CDN）
   │
   └──→ https://xxx.tcloudbaseapp.com ──→ 云托管（Express 容器）
                                            ├── MySQL（VPC 内网，可选）
                                            └── CLS（stdout 日志）
```

---

## 2. 前置

| 资源 | 要求 |
|---|---|
| CloudBase 环境 | 国内站，已开通云托管与静态托管 |
| 镜像仓库 | 腾讯云 TCR（或云托管支持的镜像来源） |
| 域名 | 测试可用默认域名；正式域名需备案 |
| 本地/CI | 能构建 Docker 镜像并推送 |

---

## 3. 镜像构建

- 构建上下文是**仓库根**：需要 `shared/` 与 `server/`。
- 多阶段：安装依赖 → 构建 shared 与 server → 运行时只带产物与生产依赖。
- `tsup` 通过 `alias` 把 `@shared` 源码打进产物，运行时不再依赖 `shared/` 目录。
- 镜像 tag 用 commit SHA，禁止只用 `latest`。
- 镜像内不得包含 `.env`、密钥、`.git`。

```dockerfile
FROM node:22-alpine
RUN corepack enable
WORKDIR /app
COPY . .
RUN npm ci --prefix server --include-workspace-root=false
RUN npm --prefix server run build
ENV NODE_ENV=production
EXPOSE 3000
CMD ["node", "server/dist/index.js"]
```

> 上面的 `npm ci` 写法只是示意；`shared` 通过别名打进产物，实际以构建验证为准。首次构建后把有效写法记入本节。

---

## 4. 发布流程

```text
1. 手动触发流水线
2. 构建镜像 → 推 TCR（tag = sha）
3. 云托管创建新版本，指定镜像
4. 等待实例就绪
5. curl https://<域名>/api/health
6. 静态托管部署 h5/dist
7. 冒烟：首页、子路由、登录、一个业务接口
```

---

## 5. 实例与成本

| 设置 | 建议 | 原因 |
|---|---|---|
| 最小实例 | 演示用 `0`，正式用 `1` | 0 省成本但有冷启动 |
| 最大实例 | 1（演示） | 防账单失控 |
| 规格 | 最低配 | Node + 连接池吃内存，别低于 512MB |
| 自动扩容 | 关闭 | 免费额度下尤其要关 |

**冷启动**：`min=0` 首次请求 1—5 秒；部署后先 `curl /api/health` 预热。

---

## 6. 静态托管

- 上传 `h5/dist`。
- 配 SPA 回退：`/* → /index.html`，否则刷新子路由 404。
- `index.html` 不缓存；带 hash 的资源长缓存。
- `VITE_API_BASE_URL` 指向云托管域名（或自定义 API 域名）。

---

## 7. 环境变量

| 位置 | 变量 |
|---|---|
| 云托管环境变量 | `PORT`（平台注入）、`DB_*`、`JWT_SECRET`、`CORS_ORIGIN` |
| 构建期 | `VITE_API_BASE_URL` |

- 密钥只配在云托管/流水线变量里，禁止进镜像。
- `CORS_ORIGIN` 包含静态托管域名。

---

## 8. 回滚

- 云托管：回滚到上一个镜像版本（分钟级）。
- 前端：重新部署上一版 `dist`。
- 数据库：迁移人工回滚。
- 回滚后重跑 `/api/health`。

---

## 9. 与方案 A 的差异

| 维度 | 方案 A（ECS） | 方案 B（云托管） |
|---|---|---|
| 运维 | Nginx + PM2 + 证书自管 | 平台托管 |
| 冷启动 | 无 | `min=0` 时有 |
| 成本 | ECS 到期后固定费用 | 按实例/用量，演示可近 0 |
| 备案 | 必须 | 默认域名可测试 |
| 控制力 | 完整 Linux | 受平台约束 |
| 适合 | 教学演示服务器 | 省运维、快速上线 |

> 方案 A 的完整初始化、发布、回滚步骤见 [05-部署方案A](./05-部署方案A-CloudBase静态+阿里云ECS.md)。

---

## 10. 发布前检查

- [ ] 镜像 tag = 本次 commit
- [ ] 端口读 `PORT`，健康检查 200
- [ ] 环境变量齐全，无密钥入库
- [ ] 静态托管回退生效（子路由 200）
- [ ] `CORS_ORIGIN` 含静态站域名
- [ ] 最小实例按场景设置（0 或 1）
- [ ] 上一版本镜像可回滚
- [ ] 预算告警已设
