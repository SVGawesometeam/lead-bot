# lead-bot

Tiny service that receives the website lead form and sends it to your Telegram.

No dependencies — plain Node.js (built-in `http` + global `fetch`, Node 18+).

## What it does

The site form POSTs `{ shop, contact }` to `POST /lead`. This service adds the
bot token (kept secret here, never in the browser) and messages your Telegram.

## Endpoints

- `GET /` — health check, returns `{ "ok": true }`.
- `POST /lead` — body `{ "shop": "...", "contact": "...", "company": "" }`.
  `company` is a honeypot: if filled, the request is silently dropped as spam.

## Environment variables

| Variable         | Required | Description                                   |
|------------------|----------|-----------------------------------------------|
| `BOT_TOKEN`      | yes      | Token from @BotFather                         |
| `CHAT_ID`        | yes      | Your numeric id from @userinfobot             |
| `ALLOWED_ORIGIN` | no       | Allowed site (default `https://inna123.ru`)   |
| `PORT`           | no       | Set automatically by Railway                  |

See `.env.example`.

## Deploy to Railway (via GitHub)

1. Push this `bot-server/` folder to a GitHub repo (can be its own repo, or this
   folder inside the site repo — set Railway's **Root Directory** to `bot-server`).
2. In Railway: **New Project -> Deploy from GitHub repo**, pick the repo.
3. Open the service -> **Variables** -> add `BOT_TOKEN`, `CHAT_ID`,
   `ALLOWED_ORIGIN=https://inna123.ru`.
4. Railway auto-detects Node and runs `npm start`.
5. Service -> **Settings -> Networking -> Generate Domain** to get a public URL.
6. Test the URL in a browser: `https://<your-app>.up.railway.app/` should show
   `{ "ok": true, "service": "lead-bot" }`.
7. Send that public URL back so the form's `LEAD_ENDPOINT` can point to
   `https://<your-app>.up.railway.app/lead`.

## Before it works

- In Telegram, press **Start** in your bot (the one the token belongs to) so it
  is allowed to message you.
- Get your `CHAT_ID` from **@userinfobot** (press Start, it replies your id).

## Run locally (optional)

```
BOT_TOKEN=... CHAT_ID=... node server.js
```
