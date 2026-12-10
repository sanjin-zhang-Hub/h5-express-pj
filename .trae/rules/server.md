# 后端规则（Express 5 + MySQL + Zod）

> 生效范围：`server/**`。

## 技术栈

Node.js 22 + Express 5 + TypeScript + Zod + mysql2 + JWT + pino + Vitest + Supertest。

## 硬规则

1. `app.ts` 只创建并导出 Express 实例；`index.ts` 才 `listen()`，并处理 `SIGTERM`。
2. 按业务域分 `features/<domain>/`：router → controller → service → repository。
3. controller 只做“取参 → Zod 校验 → 调 service → 响应”；业务在 service；SQL 在 repository。
4. 所有外部输入经 Zod，schema 来自 `@shared`；校验失败由全局中间件转 400。
5. Express 5 自动转发 async 异常，不写 `asyncHandler`，不写 try/catch 包裹控制器。
6. 错误中间件放最后，检查 `res.headersSent`；禁止返回堆栈、SQL、连接串。
7. 统一响应 `{ code, msg, data }`；错误码只来自 `shared`。
8. 只通过 `db.ts` 连接池访问；全部参数化；禁止字符串拼接。
9. 多表写入用事务；事务内禁止远程调用。
10. 状态流转用条件更新并检查影响行数；并发覆盖用 `version`。
11. 分页必须 `ORDER BY`，`pageSize ≤ 100`；禁止 N+1。
12. 鉴权：`authRequired` + `requireRole`；资源级权限在 service。
13. 登录失败计数落数据库，禁止内存计数。
14. 端口读 `process.env.PORT`；`/api/health` 不鉴权、不查库。
15. 配置在 `config.ts` 用 Zod 校验后导出；业务代码不直接读 `process.env`。
16. 每写好一个接口（router + controller 落地），必须同步把该接口写入 [docs/全量接口API文档.md](../../docs/全量接口API文档.md)；未写文档的接口视为未完成，不进入合并。

## 测试

Vitest + Supertest，导入 `app`；覆盖成功、参数缺失、未登录、无权限、不存在；禁止连生产库。

## 验证

```bash
cd server && npm run lint && npm run typecheck && npm run test && npm run build
```

## 常见违规

- controller 写 SQL 或业务判断。
- 在容器磁盘写文件、用 `setInterval` 跑定时任务。
- 把 `.env` 打进镜像或制品。
- 把 `err.stack` 返回前端。
