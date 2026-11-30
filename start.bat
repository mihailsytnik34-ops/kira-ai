@echo off
chcp 65001 >nul
title Kira Диск — Личное облачное хранилище

echo ============================================
echo    Kira Диск — Запуск личного облака
echo ============================================
echo.

where node >nul 2>nul
if %errorlevel% neq 0 (
    echo [ОШИБКА] Node.js не найден! Установите Node.js с https://nodejs.org/
    pause
    exit /b 1
)

if not exist "node_modules" (
    echo [1/3] Установка зависимостей сервера...
    call npm install
)

if not exist "client\node_modules" (
    echo [2/3] Установка зависимостей интерфейса...
    cd client
    call npm install
    cd ..
)

if not exist "client\dist\index.html" (
    echo [3/3] Сборка веб-интерфейса...
    call npm run build
)

echo.
echo Запуск сервера Kira Диск...
echo Откройте в браузере: http://localhost:3000
echo.
node server/index.js
pause
