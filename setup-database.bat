@echo off
title RentApp - Database Setup
color 0E
echo.
echo  ===============================================
echo   RentApp - PostgreSQL Database Setup
echo  ===============================================
echo.

set PG_BIN=D:\Program Files\PostgreSQL\18\bin
if not exist "%PG_BIN%\psql.exe" (
    set PG_BIN=C:\Program Files\PostgreSQL\18\bin
)

set /p PGPASSWORD=Enter PostgreSQL 'postgres' user password: 

echo.
echo [1] Checking PostgreSQL connection...
"%PG_BIN%\psql.exe" -U postgres -c "SELECT 'Connected!' as status;"
if errorlevel 1 (
    echo.
    echo [ERROR] Cannot connect to PostgreSQL with that password.
    pause
    exit /b 1
)

echo.
echo [2] Creating rentapp_db database...
"%PG_BIN%\psql.exe" -U postgres -c "CREATE DATABASE rentapp_db ENCODING 'UTF8';"
echo (Ignore 'already exists' message if re-running)

echo.
echo  ===============================================
echo   Database ready!
echo   Set DB_PASSWORD before running start-backend.bat,
echo   or update backend\src\main\resources\application.properties
echo  ===============================================
pause
