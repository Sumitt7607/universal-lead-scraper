@echo off
title Lead Scraper Server
color 0A
echo.
echo  ========================================
echo    Universal Lead Scraper - Server
echo  ========================================
echo.
echo  Starting server... Keep this window open!
echo  Open your browser to: http://localhost:3001
echo.
cd /d "%~dp0"
node scraper.js
echo.
echo  Server stopped. Press any key to restart...
pause >nul
goto :eof
