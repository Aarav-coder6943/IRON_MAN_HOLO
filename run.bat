@echo off
chdir "%~dp0"

:: --- Verify venv exists ---
if not exist .venv (
    echo.
    echo ERROR: Virtual environment not found.
    echo Please run setup.bat first to create .venv and install dependencies.
    echo.
    pause
    exit /b 1
)

:: --- Activate venv and start backend ---
call .venv\Scripts\activate.bat

echo Starting STARK-HOLO backend server...
echo.
echo Opening browser at http://127.0.0.1:8001
echo.
echo Press Ctrl+C in this window to stop the server.
echo.

:: Start the server and keep the window open
python -m backend.main

:: This line runs after the server stops (Ctrl+C)
echo.
echo Server stopped.
pause