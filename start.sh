#!/usr/bin/env bash
set -e

echo "============================================"
echo "   Kira Диск — Запуск личного облака"
echo "============================================"

if ! command -v node >/dev/null 2>&1; then
  echo "[ОШИБКА] Node.js не найден! Установите Node.js 18+ с https://nodejs.org/"
  exit 1
fi

if [ ! -d "node_modules" ]; then
  echo "[1/3] Установка зависимостей сервера..."
  npm install
fi

if [ ! -d "client/node_modules" ]; then
  echo "[2/3] Установка зависимостей интерфейса..."
  (cd client && npm install)
fi

if [ ! -f "client/dist/index.html" ]; then
  echo "[3/3] Сборка веб-интерфейса..."
  npm run build
fi

echo ""
echo "Запуск Kira Диск на http://localhost:${PORT:-3000}"
exec node server/index.js
