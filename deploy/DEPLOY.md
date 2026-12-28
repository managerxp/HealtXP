# HealthXP on a VPS (Ubuntu 22.04 / 24.04)

One server runs nginx (HTTPS), the Node backend and PostgreSQL. Only ports 22, 80 and 443 are open to the internet.
Replace `example.com` with your domain (point its DNS A record at the VPS first).

## 1. Server basics

```bash
adduser deploy && usermod -aG sudo deploy          # then log in as deploy, with an SSH key
sudo ufw allow OpenSSH && sudo ufw allow 'Nginx Full' && sudo ufw enable
sudo apt update && sudo apt install -y nginx postgresql postgresql-contrib certbot python3-certbot-nginx rclone gnupg
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash - && sudo apt install -y nodejs
```

Set `PasswordAuthentication no` in `/etc/ssh/sshd_config` once your SSH key works, then `sudo systemctl restart ssh`.
PostgreSQL listens on 127.0.0.1 only by default. Keep it that way: the database is never exposed, so the app
connects without TLS safely (same machine). If you later move it to another machine, set `DATABASE_SSL=true`.

## 2. Database

The app needs CREATEROLE (it creates a limited role that keeps each hospital's data apart) but not superuser.

```bash
sudo -u postgres psql -c "CREATE ROLE healthxp LOGIN CREATEROLE PASSWORD 'CHANGE_ME'"
sudo -u postgres psql -c "CREATE DATABASE healthxp OWNER healthxp"
```

## 3. App

```bash
sudo useradd --system --home /opt/healthxp healthxp
sudo mkdir -p /opt/healthxp && sudo chown deploy: /opt/healthxp
git clone <your repo> /opt/healthxp                 # or copy the HealtXP folder here
cd /opt/healthxp/backend && npm ci --omit=dev
cp ../deploy/backend.env.example .env && nano .env  # new secrets: openssl rand -hex 32
chmod 600 .env && mkdir -p uploads backups && sudo chown -R healthxp: uploads backups .env

cd ../frontend && npm ci
VITE_API_URL=https://example.com/api npm run build  # the address is baked into the build
```

```bash
sudo cp /opt/healthxp/deploy/healthxp.service /etc/systemd/system/
sudo systemctl enable --now healthxp
sudo journalctl -u healthxp -f      # first start creates every table (a few minutes); wait for "Database initialization completed"
```

```bash
sudo cp /opt/healthxp/deploy/nginx.conf /etc/nginx/sites-available/healthxp   # edit server_name
sudo ln -s /etc/nginx/sites-available/healthxp /etc/nginx/sites-enabled/ && sudo rm /etc/nginx/sites-enabled/default
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d health.managerxp.com                 # HTTPS, and it renews itself
```

Open `https://example.com`, sign in with the ADMIN_EMAIL account, create your first hospital.
In the Google Cloud console add `https://example.com/api/auth/google/callback` as an allowed redirect.

## 4. Backups

```bash
sudo mkdir -p /etc/healthxp /var/backups/healthxp
sudo cp /opt/healthxp/deploy/backup.env.example /etc/healthxp/backup.env
sudo nano /etc/healthxp/backup.env && sudo chmod 600 /etc/healthxp/backup.env
sudo /opt/healthxp/deploy/backup.sh                 # try it once by hand
echo '30 2 * * * root /opt/healthxp/deploy/backup.sh >> /var/log/healthxp-backup.log 2>&1' | sudo tee /etc/cron.d/healthxp-backup
```

A backup that sits only on the VPS is lost with the VPS. Set `RCLONE_REMOTE` (run `rclone config` once) so a copy
goes to another provider, and `BACKUP_PASSPHRASE_FILE` so it is encrypted first. Keep the passphrase somewhere
other than the server; without it the backup cannot be opened.

Practice a restore on a spare machine or an empty database before you need it:

```bash
/opt/healthxp/deploy/restore.sh db-XXXX.dump uploads-XXXX.tgz postgresql://healthxp:PW@127.0.0.1:5432/healthxp_restore /tmp/restored-uploads
```

Also ask your VPS provider for snapshot backups of the whole machine; it is a second safety net, not a replacement.

## 5. Updates

```bash
cd /opt/healthxp && git pull && cd backend && npm ci --omit=dev && sudo systemctl restart healthxp
cd ../frontend && npm ci && VITE_API_URL=https://example.com/api npm run build
sudo unattended-upgrades --dry-run >/dev/null 2>&1 || sudo apt install -y unattended-upgrades   # security patches for the OS
```

Run `npm audit --omit=dev` in `backend` now and then.

## Patient portal

Patients sign in at `https://your-domain/patient-login?h=<hospital id>` with a one-time code sent to their mobile. Give each hospital its own link (the id is in the hospital list). The code goes by SMS; it goes by WhatsApp only when the `WHATSAPP_*` settings and the two templates (login code, report ready) are in `.env`. When a lab report is saved, patients who ticked the WhatsApp box at registration get a message with the portal link. Their report itself is never put in the message.

## Address suggestions (optional)

Set `VITE_GOOGLE_MAPS_KEY=` in the frontend `.env` before `npm run build` and the registration address step shows a Google address search; without it the step uses only the free PIN code lookup. In Google Cloud turn on **Places API (New)**, create a key, and restrict it to your website address and to that one API. The key is visible in the browser, so that restriction is what protects it. `VITE_GOOGLE_PLACES_REGION=in` limits suggestions to India (empty = worldwide). Google bills per search; set a daily quota cap on the key.

## Before go-live

- [ ] HTTPS works and http redirects to it
- [ ] `.env` has new secrets; nothing from your PC's `.env` was copied
- [ ] `sudo ss -tlnp` shows 5432 on 127.0.0.1 only, and `sudo ufw status` is active and does not allow 6100
- [ ] a backup ran, a copy is on another machine, and a restore was practised
- [ ] `cd /opt/healthxp/backend && sudo -u healthxp node scripts/check-links.js` says all links are sound
- [ ] hospital users can sign in, and one hospital cannot see another's patients or files
- [ ] if the Ayushman Bharat (ABDM) security audit applies: it tests this deployed address, so finish the steps above first
