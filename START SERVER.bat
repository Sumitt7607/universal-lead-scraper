@echo off
title Lead Scraper - Auto Restart Server
color 0A
cd /d "%~dp0"

:restart
cls
echo.
echo  ==========================================
echo    Universal Lead Scraper  ^|  Auto-Restart
echo  ==========================================
echo.
echo  Server running at: http://localhost:3001
echo  Close this window to STOP the server.
echo  It will auto-restart if it ever stops.
echo.
echo  [%DATE% %TIME%] Starting...
echo.
node --max-old-space-size=512 scraper.js
echo.
echo  [%DATE% %TIME%] Server stopped (exit %ERRORLEVEL%). Restarting in 3s...
timeout /t 3 /nobreak >nul
goto restart
