@echo off
echo.
echo  =============================================
echo    NEBULA - Quick Start (Both Servers)
echo  =============================================
echo.
echo Starting backend server...
start "Nebula Backend" cmd /k "cd /d %~dp0backend && call venv\Scripts\activate.bat && python server.py"

timeout /t 3 /nobreak >nul

echo Starting frontend server...
start "Nebula Frontend" cmd /k "cd /d %~dp0frontend && npm run dev"

timeout /t 3 /nobreak >nul

echo.
echo Nebula is starting up!
echo   Backend:  http://localhost:8000
echo   Frontend: http://localhost:3000
echo.
echo Opening in browser...
start http://localhost:3000

echo.
echo Press any key to close this launcher (servers will keep running).
pause >nul
