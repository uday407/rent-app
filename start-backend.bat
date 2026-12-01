@echo off
title RentApp - Backend Server
color 0A
echo.
echo  ===============================================
echo   RentApp - Spring Boot Backend Starting...
echo   Port: 8080
echo  ===============================================
echo.

set GRADLE=C:\Users\dell\.gradle\wrapper\dists\gradle-8.9-bin\90cnw93cvbtalezasaz0blq0a\gradle-8.9\bin\gradle.bat

cd /d "f:\rent app\backend"

echo Starting Spring Boot...
call "%GRADLE%" bootRun

pause
