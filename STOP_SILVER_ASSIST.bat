@echo off
setlocal
cd /d "%~dp0"

if not exist ".silver_assist_pids.txt" (
  echo No .silver_assist_pids.txt found. Nothing to stop.
  pause
  exit /b 0
)

echo Stopping ONLY Silver Assist AI processes launched by START_SILVER_ASSIST.bat...
for /f "usebackq delims=" %%P in (".silver_assist_pids.txt") do (
  taskkill /PID %%P /T /F >nul 2>&1
  echo Stopped PID tree %%P
)
del /f /q ".silver_assist_pids.txt" >nul 2>&1

echo Done. Unrelated services (e.g. port 8000) were NOT modified.
pause
