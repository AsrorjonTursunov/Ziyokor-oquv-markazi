#!/usr/bin/env bash
# ZIYOKOR'ni yangilash: GitHub'dagi so'nggi kodni oladi, qayta yig'adi va ilovani qayta ishga tushiradi.
#
#   sudo bash /opt/ziyokor/deploy/update.sh
#
# Qadamlar: kod -> kutubxonalar -> frontend -> zaxira nusxa -> qayta ishga tushirish -> tekshiruv.
# Biror qadam xato bersa, skript o'sha joyda to'xtaydi. Ilova faqat oxirida qayta
# ishga tushiriladi, shuning uchun xato bo'lsa ham ishlab turgan sayt to'xtamaydi.
#
# Sozlamalar (kerak bo'lsa): BRANCH=main  SKIP_PULL=1 (kodni yangilamasdan faqat qayta yig'ish)
set -euo pipefail

APP_DIR="${APP_DIR:-/opt/ziyokor}"
APP_USER="${APP_USER:-ziyokor}"
SERVICE="${SERVICE:-ziyokor}"
HEALTH_URL="${HEALTH_URL:-http://127.0.0.1:4000/api/health}"

if [[ $EUID -ne 0 ]]; then
  echo "Root huquqi kerak: sudo bash $0" >&2
  exit 1
fi

# Every step runs as the app user, so npm install scripts never run as root.
as_app() { sudo -u "$APP_USER" -H "$@"; }

cd "$APP_DIR"
before="$(as_app git rev-parse --short HEAD)"

if [[ "${SKIP_PULL:-0}" == "1" ]]; then
  echo "==> 1/6 Kod yangilanmaydi (SKIP_PULL=1)"
else
  BRANCH="${BRANCH:-$(as_app git rev-parse --abbrev-ref HEAD)}"
  echo "==> 1/6 Kod yangilanmoqda ($BRANCH)"
  as_app git fetch --quiet origin "$BRANCH"
  as_app git merge --ff-only --quiet "origin/$BRANCH"
fi
after="$(as_app git rev-parse --short HEAD)"

echo "==> 2/6 Backend kutubxonalari"
as_app npm ci --prefix backend --omit=dev --no-audit --no-fund

echo "==> 3/6 Frontend yig'ilmoqda"
as_app npm ci --prefix frontend --no-audit --no-fund
as_app npm run build --prefix frontend

echo "==> 4/6 Zaxira nusxa"
as_app env NODE_ENV=production node backend/scripts/backup.js

echo "==> 5/6 Ilova qayta ishga tushirilmoqda"
systemctl restart "$SERVICE"

echo "==> 6/6 Tekshiruv"
for _ in $(seq 1 30); do
  if curl -fsS --max-time 2 "$HEALTH_URL" >/dev/null 2>&1; then
    echo "Tayyor: $before -> $after"
    exit 0
  fi
  sleep 1
done
echo "XATO: ilova javob bermayapti. Loglar: journalctl -u $SERVICE -n 50 --no-pager" >&2
echo "Oldingi versiya: $before (qaytish tartibi README.md da, \"Yangilash\" bo'limida)." >&2
exit 1
