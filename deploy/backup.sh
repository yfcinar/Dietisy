#!/bin/sh
# Günlük yedek: veritabanı + yüklenen dosyalar. Cron: 15 3 * * * /opt/dietisy/backup.sh
set -eu
DIR=/opt/dietisy/backups
mkdir -p "$DIR"
STAMP=$(date +%Y%m%d-%H%M)
cd /opt/dietisy
docker compose exec -T postgres pg_dump -U dietisy -Fc dietisy > "$DIR/db-$STAMP.dump"
# postgres imajı zaten kullanımda: deploy sonrası temizlik onu silmez (alpine her gece yeniden iniyordu)
docker run --rm -v dietisy_uploads:/data:ro -v "$DIR":/out postgres:16 tar czf "/out/uploads-$STAMP.tgz" -C /data .
# 14 günden eskileri sil
find "$DIR" -type f -mtime +14 -delete
echo "yedek tamam: $STAMP"
