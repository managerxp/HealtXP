# n8n for HealthXP reminders

n8n Community Edition is free to self-host for your own business.

1. Install on the server (Docker is easiest):
   `docker run -d --name n8n --restart unless-stopped -p 127.0.0.1:5678:5678 -e GENERIC_TIMEZONE=Asia/Kolkata -e HEALTHXP_URL=http://host.docker.internal:6100 -e AUTOMATION_KEY=<same key> -v n8n_data:/home/node/.n8n n8nio/n8n`
2. In `/opt/healthxp/backend/.env` set `AUTOMATION_KEY=<a random string of 16+ characters>` and restart `healthxp`.
   With this key set the app's own 15-minute timer for the three reminder jobs is off, so n8n is the only scheduler.
3. In n8n choose Import from file and pick `healthxp-reminders.json`, then Activate.
   It calls the app every 30 minutes between 8am and 8pm. The app decides who is due.
4. Messages still obey each hospital's Autopilot switches (Preview first, then Live) and quiet hours.
5. The 1-hour reminder needs its own approved WhatsApp template; put its name in `WHATSAPP_APPT_REMINDER_1H_TEMPLATE`.
   Variables, in order: patient first name, hospital name, doctor, date, time.
