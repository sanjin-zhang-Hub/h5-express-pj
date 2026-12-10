#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

if ! command -v node >/dev/null 2>&1; then
  echo "[错误] 未检测到 Node.js，请先安装 Node.js 22 LTS: https://nodejs.org/"
  exit 1
fi

if [ ! -f "$ROOT_DIR/server/.env" ]; then
  cp "$ROOT_DIR/server/.env.example" "$ROOT_DIR/server/.env"
  echo "[提示] 已自动生成 server/.env，请按需填写 DEEPSEEK_API_KEY（或设 CHAT_MOCK=true 体验离线模式）。"
fi

if [ ! -d "$ROOT_DIR/server/node_modules" ]; then
  echo "[1/2] 正在安装后端依赖 server..."
  (cd "$ROOT_DIR/server" && npm install)
fi

if [ ! -d "$ROOT_DIR/h5/node_modules" ]; then
  echo "[2/2] 正在安装前端依赖 h5..."
  (cd "$ROOT_DIR/h5" && npm install)
fi

cleanup() {
  echo ""
  echo "正在停止前后端服务..."
  kill "${SERVER_PID:-}" "${H5_PID:-}" 2>/dev/null || true
}
trap cleanup EXIT INT TERM

echo "启动后端 http://localhost:3000 ..."
(cd "$ROOT_DIR/server" && npm run dev) &
SERVER_PID=$!

echo "启动前端 http://localhost:5173 ..."
(cd "$ROOT_DIR/h5" && npm run dev) &
H5_PID=$!

echo "全部已启动！请在浏览器打开 http://localhost:5173（按 Ctrl+C 退出）"
wait
