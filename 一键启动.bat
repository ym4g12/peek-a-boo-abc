@echo off
chcp 65001 >nul
title Peek-a-Boo ABC 一键启动
cd /d "%~dp0"

echo ================================================
echo   Peek-a-Boo ABC 本地一键启动
echo ================================================
echo.

set "NPM_CMD="
for /f "delims=" %%I in ('where npm.cmd 2^>nul') do if not defined NPM_CMD set "NPM_CMD=%%I"
if not defined NPM_CMD if exist "C:\Program Files\nodejs\npm.cmd" (
    set "PATH=C:\Program Files\nodejs;%PATH%"
    set "NPM_CMD=C:\Program Files\nodejs\npm.cmd"
)

if defined NPM_CMD (
    if not exist "node_modules" (
        echo [1/2] 首次运行，正在安装依赖，请稍候...
        call "%NPM_CMD%" install
        if errorlevel 1 (
            echo.
            echo [错误] 依赖安装失败，请检查网络连接。
            pause
            exit /b 1
        )
    )
    echo 正在启动本地服务，稍后将自动打开浏览器...
    echo 提示：同一 Wi-Fi 下手机可访问下方显示的 Network 地址。
    echo 提示：关闭本窗口即可停止服务。
    echo.
    call "%NPM_CMD%" run dev -- --host --open
    if errorlevel 1 (
        echo.
        echo [错误] 启动失败，请查看上方报错信息。
        pause
    )
    exit /b 0
)

where python >nul 2>nul
if not errorlevel 1 if exist "dist\index.html" (
    echo 未检测到 Node.js，将使用 Python 启动已打包的 dist 目录...
    echo 电脑访问: http://localhost:8080
    echo 关闭本窗口即可停止服务。
    echo.
    start "" cmd /c "timeout /t 2 /nobreak >nul && start http://localhost:8080"
    python -m http.server 8080 --directory dist --bind 0.0.0.0
    pause
    exit /b 0
)

echo [错误] 未找到 Node.js (npm.cmd)，请先安装 Node.js LTS 后再双击运行。
pause
exit /b 1
