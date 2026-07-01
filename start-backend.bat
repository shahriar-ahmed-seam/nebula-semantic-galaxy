@echo off
echo.
echo  =============================================
echo    NEBULA - Starting Backend Server
echo  =============================================
echo.
cd /d "%~dp0backend"
call venv\Scripts\activate.bat
echo Starting FastAPI server on http://localhost:8000 ...
echo.
python server.py
