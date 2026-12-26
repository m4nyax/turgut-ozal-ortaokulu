#!/usr/bin/env bash
# Turgut Özal Ortaokulu — Oracle Cloud VM (92.6.57.145) Güvenli Güncelleme Betiği
# Canlı yapı:
#   - Backend API (PM2: turgutozal-api, port 3002): /home/ubuntu/turgutozal-api
#   - Frontend Statik PWA (Caddy: turgutozal.duckdns.org): /var/www/turgutozal
#   - Mevcut veriler (/home/ubuntu/turgutozal-api/data) yedeklenir ve korunur.

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
API_DIR="${API_DIR:-$HOME/turgutozal-api}"
WEB_DIR="${WEB_DIR:-/var/www/turgutozal}"

cd "$REPO_DIR"

TS="$(date +%Y%m%d-%H%M%S)"
BACKUP_DIR="$HOME/yedekler/turgutozal-$TS"
mkdir -p "$BACKUP_DIR"
if [ -d "$API_DIR/data" ]; then
  cp -a "$API_DIR/data" "$BACKUP_DIR/data"
fi
if [ -f "$API_DIR/index.js" ]; then
  cp -a "$API_DIR/index.js" "$BACKUP_DIR/index.js"
fi
echo "==> [1/5] Yedek alındı: $BACKUP_DIR"

echo "==> [2/5] GitHub'dan güncel kod çekiliyor ve derleniyor..."
git fetch origin main
git reset --hard origin/main
npm install --no-audit --no-fund
NODE_OPTIONS="${NODE_OPTIONS:---max-old-space-size=768}" npm run build

echo "==> [3/5] Backend ($API_DIR) güncelleniyor..."
mkdir -p "$API_DIR/data"
cp server/index.js "$API_DIR/index.js"
cp server/package.json "$API_DIR/package.json"
(cd "$API_DIR" && npm install --omit=dev --no-audit --no-fund)
node --check "$API_DIR/index.js"

echo "==> [4/5] Frontend ($WEB_DIR) güncelleniyor ve PM2 yeniden yükleniyor..."
sudo mkdir -p "$WEB_DIR"
sudo rm -rf "${WEB_DIR:?}/"*
sudo cp -a dist/. "$WEB_DIR/"
sudo chmod -R a+rX "$WEB_DIR"

if pm2 describe turgutozal-api >/dev/null 2>&1; then
  pm2 reload turgutozal-api --update-env
else
  pm2 start deploy/ecosystem.config.cjs
fi
pm2 save

echo "==> [5/5] Sağlık kontrolü..."
sleep 2
curl -fsS http://127.0.0.1:3002/api/health && echo ""
echo "Canlı sunucu başarıyla güncellendi!"
