#!/bin/sh
# nightly backup of the passport database and issued pdfs into ~/backups; keeps the last 14 days
# expects the repo at ~/passport (the compose project "passport", so the pdf volume is passport_storage).
# install on the server as the user that runs docker:
#   mkdir -p ~/bin ~/backups && cp ops/passport-backup.sh ~/bin/ && chmod 700 ~/bin/passport-backup.sh
#   crontab -e, then add (02:15 tbilisi):
#   15 22 * * * $HOME/bin/passport-backup.sh >> $HOME/backups/auto.log 2>&1
# the copies stay on this server: send them somewhere else too (off-site), or a lost server loses them with it
set -eu
DIR="$HOME/backups"
TS=$(date -u +%Y-%m-%d)
# backups hold student data: readable by this user only
umask 077
cd "$HOME/passport"
docker compose -f docker-compose.prod.yml exec -T db pg_dump -U passport -Fc passport > "$DIR/auto-passport-$TS.dump.part"
mv "$DIR/auto-passport-$TS.dump.part" "$DIR/auto-passport-$TS.dump"
docker run --rm -v passport_storage:/s:ro alpine tar -C /s -czf - . > "$DIR/auto-storage-$TS.tgz.part"
mv "$DIR/auto-storage-$TS.tgz.part" "$DIR/auto-storage-$TS.tgz"
find "$DIR" -maxdepth 1 -name "auto-*" -mtime +14 -delete
echo "$(date -u +%FT%TZ) ok $(du -ch "$DIR"/auto-*"$TS"* | tail -1)"
