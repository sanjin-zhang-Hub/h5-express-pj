# 全量接口 API 文档（h5-express-pj）

> 契约唯一源：`shared/src/`。所有非流式接口统一返回 `ApiResponse<T>`：`{ code, msg, data }`，`code === 0` 表示成功；所有响应头均携带 `X-Request-Id`。

---

## 1. 错误码约定

定义于 `shared/src/constants/error-code.ts`：

| 错误码 | 常量名 | HTTP 状态码 | 含义 |
| --- | --- | --- | --- |
| `0` | `OK` | 200 | 成功 |
| `40001` | `VALIDATION_FAILED` | 400 | 请求参数校验失败（ZodError 或非法 JSON） |
| `40002` | `METHOD_NOT_ALLOWED` | 405 | 请求方法不允许 |
| `40003` | `UNSUPPORTED_MEDIA_TYPE` | 415 | 请求头非 `application/json` |
| `40100` | `UNAUTHORIZED` | 401 | 未登录或 Token 失效 |
| `40300` | `FORBIDDEN` | 403 | 无权限 |
| `40401` | `NOT_FOUND` | 404 | 接口或资源不存在 |
| `40901` | `CONFLICT` | 409 | 状态冲突 |
| `50000` | `INTERNAL_ERROR` | 500 | 服务端内部错误 |

---

## 2. 健康检查：`GET /api/health`

- **鉴权**：不需要
- **用途**：验证后端存活与运行时间，不查数据库，用于容器健康检查及前端首页「测试前后端连接」胶囊。

### 响应体（200 OK）

```json
{
  "code": 0,
  "msg": "ok",
  "data": {
    "uptimeSec": 12
  }
}
```

### 字段说明

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `data.uptimeSec` | `number` | 服务已运行秒数（非负整数） |

### 验证示例

```bash
curl -i http://localhost:3000/api/health
```

---

## 3. AI 流式聊天与 Agent 工具编排：`POST /api/chat`

- **鉴权**：不需要（实训基线版本）
- **Content-Type**：请求必须为 `application/json`，响应为 `text/event-stream; charset=utf-8`（SSE）
- **内置能力**：
  1. 实验一：服务端自动注入北京时间（`Asia/Shanghai`）System Prompt
  2. 实验二：`calculator` 精确数学计算工具（`mathjs` + 白名单）
  3. 实验三：`get_weather` 心知天气实时查询工具（5 秒超时 + 友好降级）
  4. 实验四：`web_search` 开放域搜索工具（支持博查 / Tavily，8 秒超时 + 摘要裁剪）
  5. 实验五：`search_knowledge` 私有知识库 RAG 检索工具（Chroma + `BAAI/bge-m3`，无 Chroma 时自动降级本地检索）

### 请求体（`ChatRequest`）

```json
{
  "messages": [
    { "role": "user", "content": "明天去北京出差要带伞吗？顺便查下差旅报销标准，再算 3 人住 2 晚的住宿上限。" }
  ]
}
```

| 字段 | 类型 | 必填 | 约束 |
| --- | --- | --- | --- |
| `messages` | `ChatMessage[]` | 是 | 长度 1–50 |
| `messages[].role` | `'system' \| 'user' \| 'assistant'` | 是 | 枚举 |
| `messages[].content` | `string` | 是 | 非空，长度 ≤ 8000 |

### SSE 帧协议（`ChatStreamEvent`）

每帧格式为 `data: <JSON>\n\n`：

```text
data: {"phase":"start","delta":null,"accumulated":""}

data: {"phase":"tool_call","delta":null,"accumulated":"","toolCall":{"name":"get_weather","args":{"city":"北京"}}}

data: {"phase":"tool_result","delta":null,"accumulated":"","toolResult":{"name":"get_weather","output":"北京实时天气：晴，气温 8℃"}}

data: {"phase":"delta","delta":"明天北京","accumulated":"明天北京"}

data: {"phase":"done","delta":null,"accumulated":"明天北京……"}
```

| `phase` 值 | 含义 |
| --- | --- |
| `start` | 流式生成开始 |
| `tool_call` | Agent 发起工具调用（含 `toolCall.name` 与 `toolCall.args`） |
| `tool_result` | 后端执行工具完成（含 `toolResult.name` 与 `toolResult.output`） |
| `delta` | 增量文本块（逐字渲染） |
| `done` | 本轮对话正常结束 |
| `error` | 异常中止（含可读 `error` 文案） |

### 可能的错误响应（非 SSE，返回 JSON）

- `405 Method Not Allowed`（`code: 40002`）：使用 GET / PUT 等非 POST 方法调用 `/api/chat`
- `415 Unsupported Media Type`（`code: 40003`）：`Content-Type` 不是 `application/json`
- `400 Bad Request`（`code: 40001`）：缺少 `messages`、`messages` 为空数组或消息内容为空

### 验证示例

```bash
curl -N -X POST http://localhost:3000/api/chat \
  -H "Content-Type: application/json" \
  -d '{"messages":[{"role":"user","content":"今天几号？12345 * 6789 等于多少？"}]}'
```
