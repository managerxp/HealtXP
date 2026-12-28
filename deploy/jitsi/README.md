# Your own video call server (Jitsi in Docker)

HealthXP works without this: it uses the free public `meet.jit.si`, where the doctor must sign in with Google, GitHub or Facebook. With your own server, doctors sign in with a login you give them, and patients need none.

## What you need

- An Ubuntu server with 8 GB memory. It can be the HealthXP server: the script sees nginx and runs Jitsi behind it, leaving HealthXP as it is. **Back up first** (`sudo /opt/healthxp/deploy/backup.sh`).
- A web address for video, such as `meet.managerxp.com`, with a DNS "A" record pointing to the server's IP.
- Open ports **80/tcp, 443/tcp and 10000/udp**, also in the hosting provider's firewall. Without 10000/udp calls connect but may have no picture or sound.

Docker is used, not Podman: Jitsi's official setup is written for Docker.

## Install

```bash
sudo apt update && sudo apt install -y docker.io docker-compose-v2 wget unzip openssl
# only if the server already runs nginx:
sudo apt install -y certbot python3-certbot-nginx
# copy this folder (deploy/jitsi) to the server, then inside it:
sudo bash setup.sh meet.managerxp.com you@example.com
```

If the server's network card has a private address (common on AWS, Azure and Google Cloud), add the public IP as a third word.

## Tuned for 8 GB

- Video is limited to 480p and memory is capped (2 GB video bridge, 1 GB call organiser).
- A call between two people goes directly between them where their networks allow it, so the server does little.
- Recording is not installed, and logs are limited to 30 MB per part.
- For sharper video, change `RESOLUTION` and `RESOLUTION_WIDTH` in `setup.sh` to 720 and 1280, then run it again.

## Add, remove and list doctor logins

```bash
cd /opt/jitsi
P="prosodyctl --config /run/prosody/config/prosody.cfg.lua"
sudo docker compose exec prosody $P register drname meet.jitsi 'a-long-password'
sudo docker compose exec prosody $P unregister drname meet.jitsi
sudo docker compose exec prosody find /var/lib/prosody/data/meet%2ejitsi/accounts -name '*.dat'
```

The password stays in the server's command history; clear it with `history -c`.

## Point HealthXP at it

On the **HealthXP** server, add to `backend/.env`, then restart:

```
JITSI_URL=https://meet.managerxp.com
```

```bash
sudo systemctl restart healthxp
```

Visits already booked switch to the new address too. To go back, remove the line and restart.

## Test once

1. Doctor opens a video visit, chooses that they are the host and signs in with their login.
2. Patient joins from the portal on a phone using **mobile data**, not the clinic Wi-Fi.
3. Check both can see and hear each other.

## Update

Run `setup.sh` again with the same words. Passwords and logins are kept.

Official guide: https://jitsi.github.io/handbook/docs/devops-guide/devops-guide-docker
