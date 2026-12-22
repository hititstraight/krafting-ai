#!/usr/bin/env bash
# Krafting AI: Webseite auf den Hetzner-Server kopieren.
# Einmal anpassen: SERVER (z. B. root@123.45.67.89 oder ein Alias aus ~/.ssh/config)
# und ZIEL (der Ordner, aus dem der Webserver die Seite ausliefert).
set -euo pipefail

SERVER="${SERVER:-BITTE-EINTRAGEN}"          # z. B. root@krafting-server
ZIEL="${ZIEL:-/var/www/krafting-ai}"          # Webroot auf dem Server

cd "$(dirname "$0")"

if [ "$SERVER" = "BITTE-EINTRAGEN" ]; then
  echo "Bitte SERVER in deploy.sh eintragen (oder: SERVER=user@host ./deploy.sh)"; exit 1
fi

# Nur das, was online gehört
DATEIEN=(index.html julius.jpg impressum.html datenschutz.html experience.css experience.js favicon.svg assets)

echo "Probelauf (es wird noch nichts kopiert):"
rsync -avzn "${DATEIEN[@]}" "$SERVER:$ZIEL/"
read -r -p "So hochladen? [j/N] " ok
[ "$ok" = "j" ] || { echo "Abgebrochen."; exit 0; }

rsync -avz "${DATEIEN[@]}" "$SERVER:$ZIEL/"
echo "Fertig. Seite im Browser neu laden (ggf. Cache leeren)."
