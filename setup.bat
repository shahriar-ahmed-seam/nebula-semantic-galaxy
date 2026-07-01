@echo off
echo.
echo  =============================================
echo    NEBULA - 3D Semantic File System
echo    Setup Script (Windows)
echo  =============================================
echo.

:: Check Python
echo [1/4] Checking Python...
python --version >nul 2>&1
if errorlevel 1 (
    echo ERROR: Python not found. Install Python 3.10+ from python.org
    pause
    exit /b 1
)

:: Check Node
echo [2/4] Checking Node.js...
node --version >nul 2>&1
if errorlevel 1 (
    echo ERROR: Node.js not found. Install Node.js 18+ from nodejs.org
    pause
    exit /b 1
)

:: Setup Python Backend
echo [3/4] Setting up Python backend...
cd backend

if not exist "venv" (
    echo   Creating virtual environment...
    python -m venv venv
)

echo   Activating venv and installing dependencies...
call venv\Scripts\activate.bat
pip install -r requirements.txt --quiet

:: Copy .env if not exists
if not exist ".env" (
    copy .env.example .env >nul
    echo   Created .env from template - edit it to set your Gemini API key
)

cd ..

:: Setup React Frontend
echo [4/4] Setting up React frontend...
cd frontend
call npm install
cd ..

echo.
echo  =============================================
echo    Setup Complete!
echo  =============================================
echo.
echo  To start Nebula:
echo    1. Start backend:  cd backend ^& venv\Scripts\activate ^& python server.py
echo    2. Start frontend: cd frontend ^& npm run dev
echo    3. Open: http://localhost:3000
echo.
pause
