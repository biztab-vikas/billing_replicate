@echo off
cd /d "%~dp0"
if not exist ".venv" (
    python -m venv .venv
)
call .venv\Scripts\activate
python -m pip install --upgrade pip
pip install -r requirements.txt
if not exist ".env" (
    copy .env.example .env
    echo.
    echo Created .env. Edit DATABASE_URL with your PostgreSQL password, then run this file again.
    pause
    exit /b 1
)
uvicorn main:app --reload --host 127.0.0.1 --port 8000
