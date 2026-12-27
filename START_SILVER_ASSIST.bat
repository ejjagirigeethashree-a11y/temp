@echo off
setlocal
cd /d "%~dp0"

echo Starting Silver Assist AI (Backend :8001, Frontend :5173)...
set "PY=C:\Users\prash\AppData\Local\Python\bin\python.exe"
if not exist "%PY%" set "PY=python"

powershell -NoProfile -Command "$p1 = Start-Process -FilePath '%PY%' -ArgumentList '-m','uvicorn','backend.main:app','--host','127.0.0.1','--port','8001' -WorkingDirectory '%~dp0' -PassThru -WindowStyle Minimized; $env:VITE_API_BASE_URL='http://127.0.0.1:8001'; $env:VITE_WS_URL='ws://127.0.0.1:8001/ws/live'; $p2 = Start-Process -FilePath 'npm.cmd' -ArgumentList 'run','dev','--','--host','127.0.0.1','--port','5173' -WorkingDirectory '%~dp0frontend' -PassThru -WindowStyle Minimized; @($p1.Id, $p2.Id) | Set-Content -Path '%~dp0.silver_assist_pids.txt'"

echo.
echo Silver Assist AI launched!
echo   Frontend : http://127.0.0.1:5173
echo   Backend  : http://127.0.0.1:8001/docs
echo   WebSocket: ws://127.0.0.1:8001/ws/live
echo.
echo Note: Port 8000 is intentionally left untouched for any unrelated services.
pause
