@echo off
chdir "%~dp0"

:: --- Python venv setup ---
where python >nul 2>nul
if %errorlevel% neq 0 (
    echo.
    echo ERROR: Python not found in PATH. Install Python 3.11+ first.
    pause
    exit /b 1
)

echo Creating virtual environment...
python -m venv .venv

echo Activating venv...
call .venv\Scripts\activate.bat

echo Upgrading pip...
python -m pip install --upgrade pip >nul 2>&1

echo Installing backend dependencies...
python -m pip install -r requirements.txt >nul 2>&1

if %errorlevel% neq 0 (
    echo.
    echo WARNING: pip install had errors. Check requirements.txt.
    pause
    exit /b 1
)

echo.
echo Backend dependencies installed successfully.

:: --- Frontend (optional: just notes, no npm required due to CDN import map) ---
echo.
echo Frontend uses CDN import maps — no npm install required.
echo If you wish to use a build step (Vite/React), run 'npm install' in the frontend dir.
echo However, the application works as-is with CDN imports.

echo.
echo === Setup Complete ===
echo Run "run.bat" to start the server.
echo =====================
pause