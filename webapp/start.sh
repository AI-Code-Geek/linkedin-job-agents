#!/usr/bin/env bash
# Starts the FastAPI backend (http://localhost:8000) and the Next.js frontend
# (http://localhost:3005) for local dev. Run from anywhere - it cd's to its own directory.
set -e
cd "$(dirname "$0")"

if [ ! -d backend/.venv ]; then
  echo "Creating Python virtual environment..."
  python -m venv backend/.venv
fi

if [ -x backend/.venv/Scripts/python.exe ]; then
  PYTHON_BIN="backend/.venv/Scripts/python.exe"
else
  PYTHON_BIN="backend/.venv/bin/python"
fi

echo "Checking backend dependencies..."
"$PYTHON_BIN" -m pip install -q -r backend/requirements.txt

if [ ! -d frontend/node_modules ]; then
  echo "Installing frontend dependencies..."
  npm --prefix frontend install
fi

echo "Starting backend  -> http://localhost:8000"
"$PYTHON_BIN" -m uvicorn main:app --app-dir backend --port 8000 &
BACKEND_PID=$!

echo "Starting frontend -> http://localhost:3005"
npm --prefix frontend run dev &
FRONTEND_PID=$!

trap 'echo; echo "Stopping..."; kill "$BACKEND_PID" "$FRONTEND_PID" 2>/dev/null' INT TERM EXIT

wait
