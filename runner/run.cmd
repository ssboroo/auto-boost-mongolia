@echo off
setlocal
cd /d "%~dp0"
set PYTHONUTF8=1
if not exist .venv\Scripts\python.exe py -3 -m venv .venv
if errorlevel 1 goto end
.venv\Scripts\python.exe -m pip install -r requirements.txt || goto end
.venv\Scripts\python.exe -m playwright install chromium || goto end
if "%~1"=="" (.venv\Scripts\python.exe runner.py) else (.venv\Scripts\python.exe runner.py "%~1")
:end
pause
