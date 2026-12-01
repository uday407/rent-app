@echo off
title RentApp - Local Demo Mode (No DB Password Needed)
color 0B
echo.
echo  ============================================
echo   RentApp - Local Demo Startup
echo   Backend  : http://localhost:8080 (local profile)
echo   Frontend : http://localhost:3000
echo  ============================================
echo.
start "RentApp Backend (Local)" cmd /k "cd /d f:\rent app\backend && C:\Users\dell\.gradle\wrapper\dists\gradle-8.9-bin\90cnw93cvbtalezasaz0blq0a\gradle-8.9\bin\gradle.bat bootRun --args=--spring.profiles.active=local"

echo Waiting 20 seconds for backend to initialize...
timeout /t 20 /nobreak

start "RentApp Frontend" cmd /k "cd /d f:\rent app\frontend && npm start"
echo.
echo Open http://localhost:3000 in your browser!
pause
