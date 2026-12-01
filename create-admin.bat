@echo off
title RentApp - Production Admin Bootstrap Info
color 0D
echo.
echo  ==========================================================
echo   RentApp - Secure Admin Bootstrap (Production)
echo  ==========================================================
echo.
echo   Public /api/auth/register disables ADMIN signup for security.
echo   To create your initial production Admin user, set these
echo   environment variables before starting the backend:
echo.
echo     set ADMIN_EMAIL=admin@yourdomain.com
echo     set ADMIN_PASSWORD=YourStrongPasswordHere
echo.
echo   Then start the backend with start-backend.bat (or prod profile).
echo   The first Admin account is created automatically on startup.
echo.
pause
