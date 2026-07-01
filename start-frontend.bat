@echo off
echo.
echo  =============================================
echo    NEBULA - Starting Frontend Dev Server
echo  =============================================
echo.
cd /d "%~dp0frontend"
echo Starting Vite dev server on http://localhost:3000 ...
echo.
call npm run dev
