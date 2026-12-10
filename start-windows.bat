@echo off
chcp 65001 >nul
setlocal

where node >nul 2>nul
if %errorlevel% neq 0 (
  echo [错误] 未检测到 Node.js，请先安装 Node.js 22 LTS: https://nodejs.org/
  pause
  exit /b 1
)

if not exist "server\.env" (
  copy "server\.env.example" "server\.env" >nul
  echo [提示] 已自动生成 server\.env，请打开填写 DEEPSEEK_API_KEY（或将 CHAT_MOCK=true 用于离线体验）。
)

if not exist "server\node_modules" (
  echo [1/2] 正在安装后端依赖 server...
  pushd server
  call npm install
  if %errorlevel% neq 0 (
    popd
    echo [错误] 后端依赖安装失败。
    pause
    exit /b 1
  )
  popd
)

if not exist "h5\node_modules" (
  echo [2/2] 正在安装前端依赖 h5...
  pushd h5
  call npm install
  if %errorlevel% neq 0 (
    popd
    echo [错误] 前端依赖安装失败。
    pause
    exit /b 1
  )
  popd
)

echo 正在启动后端 (http://localhost:3000) 与前端 (http://localhost:5173)...
start "h5-express-server" cmd /k "cd /d %~dp0server && npm run dev"
start "h5-express-h5" cmd /k "cd /d %~dp0h5 && npm run dev"

echo 启动完成！请在浏览器打开 http://localhost:5173
pause
