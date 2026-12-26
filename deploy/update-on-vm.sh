#!/usr/bin/env bash
# Turgut Özal Ortaokulu — Canlı Sunucu (PM2 + Nginx/Caddy) Güvenli Güncelleme Betiği
# Mevcut server/data/ (db.json, vapid.json, secret.key) verilerini KESİNLİKLE korur.

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APP_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
cd "$APP_DIR"

echo "==> [1/5] GitHub'dan güncel kod çekiliyor..."
git fetch origin main
git reset --hard origin/main

echo "==> [2/5] Kök ve sunucu bağımlılıkları kuruluyor..."
npm install --no-audit --no-fund
(cd server && npm install --omit=dev --no-audit --no-fund)

echo "==> [3/5] Üretim ön yüz paketi (dist/) derleniyor..."
NODE_OPTIONS="${NODE_OPTIONS:---max-old-space-size=1024}" npm run build

echo "==> [4/5] PM2 servisi yeniden yükleniyor..."
if command -v pm2 >/dev/null 2>&1; then
  PM2_NAME=""
  for candidate in turgut-ozal turgut-ozal-ortaokulu turgutozal turgutozal-api; do
    if pm2 describe "$candidate" >/dev/null 2>&1; then
      PM2_NAME="$candidate"
      break
    fi
  done

  if [ -n "$PM2_NAME" ]; then
    pm2 reload "$PM2_NAME" --update-env
  else
    pm2 start deploy/ecosystem.config.cjs
  fi
  pm2 save
fi

echo "==> [5/5] Sağlık kontrolü (http://127.0.0.1:3002/api/health)..."
sleep 2
curl -fsS http://127.0.0.1:3002/api/health && echo ""
echo "Sunucu başarıyla güncellendi!"
