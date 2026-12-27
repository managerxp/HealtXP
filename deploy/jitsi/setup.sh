#!/usr/bin/env bash
# Install or update your own Jitsi video server (official docker-jitsi-meet release).
# Use a separate Ubuntu server: it takes ports 80 and 443.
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
set_env HTTP_PORT 80
set_env HTTPS_PORT 443
set_env ENABLE_HTTP_REDIRECT 1
set_env ENABLE_LETSENCRYPT 1
set_env LETSENCRYPT_DOMAIN "$domain"
set_env LETSENCRYPT_EMAIL "$email"
set_env LETSENCRYPT_ACME_SERVER letsencrypt
# Only signed-in users (doctors) can start a meeting; patients join as guests.
set_env ENABLE_AUTH 1
set_env ENABLE_GUESTS 1
set_env AUTH_TYPE internal
set_env RESTART_POLICY unless-stopped
if [ -n "$ip" ]; then set_env JVB_ADVERTISE_IPS "$ip"; fi

mkdir -p config/{web,prosody/config,prosody/prosody-plugins-custom,jicofo,jvb,jigasi,jibri,transcriber} \
         config/storage/{jibri,prosody,transcripts,web} config/tmp/{web-crontabs,web-load-test}
chown -R 1000:1000 config/storage config/tmp   # the containers run as user 1000

docker compose pull
docker compose up -d
echo "Started. Open https://$domain, then add a doctor login (see README.md)."
