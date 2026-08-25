@echo off
setlocal

cd /d "%~dp0"

if not exist backend\.venv (
    echo Creating Python virtual environment...
    python -m venv backend\.venv
)

echo Checking backend dependencies...
"%~dp0backend\.venv\Scripts\python.exe" -m pip install -q -r "%~dp0backend\requirements.txt"

if not exist frontend\node_modules (
    echo Installing frontend dependencies...
    call npm --prefix "%~dp0frontend" install
)

echo Starting backend  -^> http://localhost:8000
start "Job Agent - Backend" cmd /k ""%~dp0backend\.venv\Scripts\python.exe" -m uvicorn main:app --app-dir "%~dp0backend" --port 8000"

echo Starting frontend -^> http://localhost:3005
start "Job Agent - Frontend" cmd /k "npm --prefix "%~dp0frontend" run dev"

echo.
echo Both servers are starting in separate windows.
echo   Backend:  http://localhost:8000
echo   Frontend: http://localhost:3005
echo Close those windows (or Ctrl+C in each) to stop them.

endlocal
