#!/usr/bin/env bash
# Install or update your own Jitsi video server (official docker-jitsi-meet release).
# Tuned for an 8 GB Ubuntu server. If nginx is already there (HealthXP's server),
# Jitsi runs behind it; otherwise Jitsi takes ports 80 and 443 itself.
#   sudo bash setup.sh meet.example.com you@example.com [public-ip]
# Run it again later to update; passwords and doctor logins are kept.
set -euo pipefail

domain=${1:?usage: sudo bash setup.sh <domain> <email> [public-ip]}
email=${2:?usage: sudo bash setup.sh <domain> <email> [public-ip]}
ip=${3:-}
dir=${JITSI_DIR:-/opt/jitsi}

for cmd in docker wget unzip openssl; do
  command -v "$cmd" >/dev/null || { echo "Missing: $cmd (see README.md)"; exit 1; }
done
docker compose version >/dev/null || { echo "Missing: docker compose (see README.md)"; exit 1; }

tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
url=$(wget -qO- https://api.github.com/repos/jitsi/docker-jitsi-meet/releases/latest | grep '"zipball_url"' | cut -d'"' -f4)
wget -qO "$tmp/release.zip" "$url"
unzip -q "$tmp/release.zip" -d "$tmp/out"
mkdir -p "$dir"
cp -a "$tmp"/out/*/. "$dir/"
cd "$dir"

set_env() { sed -i "/^#\{0,1\}$1=/d" .env; printf '%s=%s\n' "$1" "$2" >> .env; }

if [ ! -f .env ]; then
  cp env.example .env
  ./gen-passwords.sh
fi
chmod 600 .env
set_env CONFIG "$dir/config"
set_env TZ Asia/Kolkata
set_env PUBLIC_URL "https://$domain"
if command -v nginx >/dev/null; then
  command -v certbot >/dev/null || { echo "Missing: certbot (see README.md)"; exit 1; }
  behind_nginx=1
  set_env HTTP_PORT 8000
  set_env HTTPS_PORT 8443
  set_env DISABLE_HTTPS 1
  set_env ENABLE_HTTP_REDIRECT 0
  set_env ENABLE_LETSENCRYPT 0
  # nginx is the only way in: keep the web ports off the internet.
  sed -i 's/\(["'\'']\)\(\${HTTPS\{0,1\}_PORT}:\)/\1127.0.0.1:\2/' docker-compose.yml
  [ "$(grep -c '127.0.0.1:${HTTPS\{0,1\}_PORT}' docker-compose.yml)" = 2 ] || { echo "Could not lock the web ports; stopping."; exit 1; }
else
  behind_nginx=
  set_env HTTP_PORT 80
  set_env HTTPS_PORT 443
  set_env ENABLE_HTTP_REDIRECT 1
  set_env ENABLE_LETSENCRYPT 1
fi
set_env LETSENCRYPT_DOMAIN "$domain"
set_env LETSENCRYPT_EMAIL "$email"
set_env LETSENCRYPT_ACME_SERVER letsencrypt
# Only signed-in users (doctors) can start a meeting; patients join as guests.
set_env ENABLE_AUTH 1
set_env ENABLE_GUESTS 1
set_env AUTH_TYPE internal
set_env RESTART_POLICY unless-stopped
# Fit 8 GB, shared with other programs: cap memory and video size. No recording.
set_env VIDEOBRIDGE_MAX_MEMORY 2048m
set_env JICOFO_MAX_MEMORY 1024m
set_env RESOLUTION 480
set_env RESOLUTION_WIDTH 854
set_env ENABLE_P2P 1   # two people talk directly, so the server does little

# Stop logs filling the disk.
{
  echo "services:"
  for s in web prosody jicofo jvb; do
    printf '  %s:\n    logging:\n      driver: json-file\n      options: { max-size: "10m", max-file: "3" }\n' "$s"
  done
} > docker-compose.override.yml

if [ -n "$ip" ]; then set_env JVB_ADVERTISE_IPS "$ip"; fi

mkdir -p config/{web,prosody/config,prosody/prosody-plugins-custom,jicofo,jvb,jigasi,jibri,transcriber} \
         config/storage/{jibri,prosody,transcripts,web} config/tmp/{web-crontabs,web-load-test}
chown -R 1000:1000 config/storage config/tmp   # the containers run as user 1000

docker compose pull
docker compose up -d
if [ -n "$behind_nginx" ]; then
  site=${NGINX_DIR:-/etc/nginx}/sites-available/jitsi
  if [ ! -f "$site" ]; then
    sed "s/DOMAIN/$domain/" > "$site" <<'NGINX'
server {
    listen 80;
    server_name DOMAIN;
    location /xmpp-websocket {
        proxy_pass http://127.0.0.1:8000$request_uri;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_read_timeout 900;
    }
    location / {
        proxy_pass http://127.0.0.1:8000/;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
    }
}
NGINX
    ln -sf "$site" "${NGINX_DIR:-/etc/nginx}/sites-enabled/jitsi"
    nginx -t
    systemctl reload nginx
  fi
  grep -q ssl_certificate "$site" || certbot --nginx -d "$domain" -m "$email" --agree-tos --redirect -n
fi

echo "Started. Open https://$domain, then add a doctor login (see README.md)."
