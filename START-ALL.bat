@echo off
title RentApp - Full Stack
color 0F
echo.
echo  ============================================
echo   RentApp - Full Stack Startup
echo   Backend  : http://localhost:8080
echo   Frontend : http://localhost:3000
echo  ============================================
echo.
echo Starting Backend in background...
start "RentApp Backend" cmd /k "cd /d f:\rent app\backend && C:\Users\dell\.gradle\wrapper\dists\gradle-8.9-bin\90cnw93cvbtalezasaz0blq0a\gradle-8.9\bin\gradle.bat bootRun"

echo Waiting 25 seconds for backend to start...
timeout /t 25 /nobreak

echo.
echo Starting Frontend...
start "RentApp Frontend" cmd /k "cd /d f:\rent app\frontend && npm start"

echo.
echo  ============================================
echo   Both servers started!
echo   Open: http://localhost:3000
echo  ============================================
pause
