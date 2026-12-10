# Gitee Go 流水线设计（手动触发 + 缓存）

> 两份部署方案共用一套流水线骨架，差异只在“后端发布目标”。
> 目标：**手动运行、构建缓存、可回滚、不误发布**。
> 部署细节见 [05-部署方案A](./05-部署方案A-CloudBase静态+阿里云ECS.md)（ECS）/ [06-部署方案B](./06-部署方案B-全CloudBase.md)（云托管）。

---

## 1. 两条流水线

| 流水线 | 触发 | 产物 | 发布目标 |
|---|---|---|---|
| `h5-build` | 手动 | `h5/dist` | CloudBase 静态托管 |
| `server-build` | 手动 | `server/dist` + 依赖清单，或 Docker 镜像 | 方案 A：ECS；方案 B：云托管 |

`contracts`/`shared` 变更没有独立流水线：它由两条流水线各自在构建时带入。

---

## 2. 为什么手动触发

- 生产发布不可逆，push 即上线风险太高。
- 免费构建时长有限（每仓库约 200 分钟 + 每月数百分钟），不应每次 push 都跑全量。
- 手动触发可在运行前填参数（环境、版本说明），便于追溯。

**配置要点**：触发方式只保留“手动”，关闭 push / PR 自动触发；需要自动校验时，另建一条只跑 lint/test 的轻量流水线（不部署）。

---

## 3. 缓存设计

缓存的目标是“依赖不变就不重装、镜像层不变就复用”。

| 缓存对象 | 键 | 失效条件 |
|---|---|---|
| npm 缓存（`~/.npm`） | `h5/package-lock.json` 哈希 | 锁文件变化 |
| `node_modules` | 锁文件哈希 + Node 大版本 | 同上 |
| Docker 层 | 基础镜像 + `package-lock.json` + Dockerfile | 任一变化 |
| 构建产物 | **不缓存** | 每次重建，避免脏产物 |

做法：

- `npm ci --prefer-offline`，命中缓存时明显更快。
- 缓存目录跨流水线复用；键里带 Node 版本，避免 ABI 不一致。
- Docker 构建用 `--cache-from` 上一次的镜像，或构建器自带的层缓存。
- 缓存上限要设，超限先淘汰旧键。

> Gitee Go 的缓存配置字段以当前版本文档为准；没有原生缓存时，退化为“制品复用 + 依赖目录挂载”。

---

## 4. 阶段设计

### 4.1 `h5-build`

```text
1. 检出代码
2. 恢复 npm 缓存（键 = lockfile 哈希）
3. npm ci
4. lint → typecheck → test
5. build（注入 VITE_API_BASE_URL）
6. 上传静态托管（tcb hosting deploy 或控制台）
7. 冒烟：首页 200、子路由 200
8. 保存制品（dist，保留 3 版）
```

任一步失败即停止，不进入发布。

### 4.2 `server-build`（方案 A：ECS）

```text
1. 检出代码
2. 恢复 npm 缓存
3. npm ci → lint → typecheck → test
4. build（tsup）
5. 打包制品：dist + package.json + package-lock.json
6. 主机部署：上传 → 解压到 releases/<sha> → npm ci --omit=dev → 切软链 → pm2 reload
7. 冒烟：curl /api/health
```

### 4.3 `server-build`（方案 B：云托管）

```text
1. 检出代码
2. 恢复 Docker 层缓存
3. docker build（tag = sha）
4. 推送 TCR
5. 云托管更新版本（指定 tag）
6. 冒烟：curl /api/health
7. 失败则回滚到上一 tag
```

---

## 5. 变量与密钥

| 类型 | 变量 | 用途 |
|---|---|---|
| 构建变量 | `VITE_API_BASE_URL` | 前端构建期注入 |
| 部署变量 | `TCB_ENV_ID` / `TCB_API_KEY` | 静态托管、云托管 |
| 部署变量 | `TCR_REGISTRY` / `TCR_USER` / `TCR_PASSWORD` | 镜像推送 |
| 部署变量 | `ECS_HOST` / `ECS_USER` / `SSH_KEY` | 方案 A 主机部署 |
| 运行时 | `DB_*` / `JWT_SECRET` | 配在服务器/云托管，不进流水线 |

- 全部放 Gitee 加密变量；日志掩码。
- 子账号最小权限，定期轮换。
- 禁止把密钥写进 `.workflow` 文件。

---

## 6. 冒烟与回滚

| 检查 | 期望 |
|---|---|
| `GET /api/health` | 200，`code: 0` |
| 静态首页 | 200 |
| 子路由直访 | 200（SPA 回退生效） |
| 登录接口 | 正常返回或明确 401 |
| 日志 | 有 `request-id`，无敏感字段 |

冒烟失败：ECS 切回上一个 release；云托管回滚上一镜像；前端重传上一版 `dist`。

---

## 7. 并发与顺序

- 同一环境同一时间只允许一条部署流水线：开启串行/互斥。
- 先发后端、再发前端：新接口对旧前端保持兼容。
- 契约变更时两条流水线都要跑，但可以串行执行。

---

## 8. 免费额度

- 单仓库约 200 分钟永久免费；个人/组织每月另有数百分钟。
- 一次构建 2—5 分钟，手动触发下足够课程项目使用。
- 省时手段：缓存、只跑受影响模块、把 `lint/test` 与部署拆开。

---

## 9. 落地顺序

1. 先手动跑通 `h5-build`，确认静态托管能更新。
2. 再跑 `server-build`，只到“构建 + 制品”，不部署。
3. 接部署，先测试环境，再生产。
4. 加冒烟与回滚。
5. 最后加缓存，观察命中率与时长。
