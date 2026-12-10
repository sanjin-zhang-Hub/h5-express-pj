# 部署方案 A：CloudBase 静态托管 + 阿里云 ECS

> 前端静态站放 CloudBase，后端 Express 跑在阿里云 ECS（Nginx + PM2）。
> 适用于：想演示“真实服务器”、需要完整 Node 能力、已有阿里云免费额度。
> 另一套方案见 [06-部署方案B](./06-部署方案B-全CloudBase.md)；流水线见 [07-GiteeGo流水线](./07-GiteeGo流水线设计.md)。

---

## 1. 拓扑

```text
浏览器 / H5
   │ HTTPS
   ├──→ CloudBase 静态托管（h5/dist）
   │
   └──→ https://api.example.com ──→ 阿里云 ECS
                                     ├── Nginx（TLS 终止、/api 反代）
                                     ├── PM2（Express）
                                     └── MySQL（可选，内网/本机）
```

---

## 2. 前置资源

| 资源 | 要求 | 备注 |
|---|---|---|
| CloudBase 环境 | 国内站，静态托管已开通 | 记录环境 ID |
| 阿里云 ECS | 2 核 2G 起，Linux | 免费试用约 3 个月；学生机最长 7 个月 |
| 域名 | 已 ICP 备案 | 指向 ECS 弹性公网 IP；H5 可用 CloudBase 默认域名测试 |
| HTTPS 证书 | 免费 DV 或 Let's Encrypt | 有效期通常 3 个月，设到期提醒 |
| 安全组 | 只开 80 / 443 | 3000 端口不对公网开放 |

> 备案是长周期项，先启动；没备案前只能用默认域名或 IP 做内部测试。

---

## 3. ECS 初始化（一次性）

```text
/srv/app/
├── releases/
│   ├── <sha-1>/
│   └── <sha-2>/
├── current -> releases/<sha-2>   # 软链，切换即发布
└── shared/                       # 跨版本共享（如上传目录）
```

- 安装 Node 22、Nginx、PM2。
- server 的 `.env` 放在 `/srv/app/shared/.env`，**不进制品**。
- 日志交给 PM2 / stdout，再由日志服务采集。

---

## 4. 发布流程

```text
1. Gitee Go 手动触发
2. npm ci → lint/typecheck/test → build
3. 产物：h5/dist（传 CloudBase）、server/dist + package*.json（传 ECS）
4. ECS：解压到 releases/<sha>/
5. npm ci --omit=dev（在 releases/<sha> 内）
6. 切 current 软链
7. pm2 reload app（零停机）
8. nginx -s reload（若配置有变）
9. curl -f https://api.example.com/api/health
```

失败时软链不切换，或切回上一个 release。

---

## 5. Nginx 要点

- 443 监听，HTTP 301 到 HTTPS。
- `location /api/` 反代 `127.0.0.1:3000`，带 `X-Forwarded-For` / `X-Real-IP`。
- `client_max_body_size` 按业务上限设置（默认 1MB 常不够）。
- 开启 gzip；静态资源长缓存，`index.html` 不缓存。
- 只暴露 443，PM2 端口仅本机监听。

---

## 6. 环境变量

| 位置 | 变量 | 说明 |
|---|---|---|
| ECS `/srv/app/shared/.env` | `PORT` / `DB_*` / `JWT_SECRET` / `CORS_ORIGIN` | 由服务器持有，禁止进仓库 |
| Gitee Go 变量 | `ECS_HOST` / `ECS_USER` / `SSH_KEY` | 部署凭据 |
| Gitee Go 变量 | `VITE_API_BASE_URL` | 构建期注入 |

`CORS_ORIGIN` 必须包含 CloudBase 静态站的正式域名。

---

## 7. 回滚

- 后端：`ln -sfn releases/<上一个> current && pm2 reload app`。
- 前端：静态托管重新部署上一版 `dist`（保留最近 3 个制品）。
- 数据库：迁移脚本人工回滚，禁止自动。
- 回滚后必须重跑 `/api/health` 与首页冒烟。

---

## 8. 成本与到期

| 项 | 说明 |
|---|---|
| ECS 免费试用 | 个人约 300 元额度（按小时扣），低配才可能撑满 3 个月 |
| 学生机 | 最长 7 个月 2 核 2G，性价比最高 |
| 公网带宽 | 常另计，注意按流量/按带宽的选择 |
| 到期 | IP 可能变化，域名解析与证书都要跟着改 |

**建议**：把 ECS 当“可替换环境”，配置全部外置，数据有备份，换机时能一键重跑。

---

## 9. 发布前检查

- [ ] 域名已备案，解析到 ECS
- [ ] 证书有效，HTTP 自动跳 HTTPS
- [ ] 安全组只开 80/443
- [ ] `/api/health` 公网可访问
- [ ] `CORS_ORIGIN` 含静态站域名
- [ ] 前端 `VITE_API_BASE_URL` 指向 API 域名
- [ ] PM2 进程随系统启动（`pm2 startup` + `pm2 save`）
- [ ] 备份与日志采集已配
- [ ] 回滚脚本验证过一次
