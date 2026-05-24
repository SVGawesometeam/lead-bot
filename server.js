// Lead-form -> Telegram bot relay.
//
// The website form POSTs { shop, contact } here. This service holds the bot
// token privately (as a Railway environment variable) and forwards the lead to
// your personal Telegram chat. The token is never exposed to the browser.
//
// Required env vars (set these in Railway -> Variables):
//   BOT_TOKEN       token from @BotFather
//   CHAT_ID         your numeric id from @userinfobot
// Optional:
//   ALLOWED_ORIGIN  the site allowed to call this (default https://inna123.ru)
//   PORT            Railway sets this automatically

const http = require('http');

const BOT_TOKEN = process.env.BOT_TOKEN;
const CHAT_ID = process.env.CHAT_ID;
const ALLOWED_ORIGIN = process.env.ALLOWED_ORIGIN || 'https://inna123.ru';
const PORT = process.env.PORT || 3000;

// Basic in-memory rate limit: max 5 submissions per IP per minute.
const hits = new Map();
const WINDOW_MS = 60 * 1000;
const MAX_PER_WINDOW = 5;

function rateLimited(ip) {
  const now = Date.now();
  const arr = (hits.get(ip) || []).filter((t) => now - t < WINDOW_MS);
  arr.push(now);
  hits.set(ip, arr);
  return arr.length > MAX_PER_WINDOW;
}

function send(res, status, body) {
  res.writeHead(status, {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': ALLOWED_ORIGIN,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  });
  res.end(JSON.stringify(body));
}

const server = http.createServer((req, res) => {
  // CORS preflight
  if (req.method === 'OPTIONS') return send(res, 204, {});

  // Health check
  if (req.method === 'GET' && req.url === '/') {
    return send(res, 200, { ok: true, service: 'lead-bot' });
  }

  if (req.method !== 'POST' || req.url !== '/lead') {
    return send(res, 404, { ok: false, error: 'not_found' });
  }

  const ip =
    (req.headers['x-forwarded-for'] || '').split(',')[0].trim() ||
    req.socket.remoteAddress ||
    'unknown';
  if (rateLimited(ip)) return send(res, 429, { ok: false, error: 'too_many_requests' });

  let raw = '';
  req.on('data', (chunk) => {
    raw += chunk;
    if (raw.length > 10000) req.destroy(); // guard against huge payloads
  });

  req.on('end', async () => {
    let data;
    try {
      data = JSON.parse(raw || '{}');
    } catch {
      return send(res, 400, { ok: false, error: 'bad_json' });
    }

    // Honeypot: real users never fill the hidden "company" field. If it has a
    // value, it's a bot — pretend success and drop it silently.
    if (data.company) return send(res, 200, { ok: true });

    const shop = String(data.shop || '').trim().slice(0, 500);
    const contact = String(data.contact || '').trim().slice(0, 200);
    if (!shop || !contact) return send(res, 400, { ok: false, error: 'missing_fields' });

    const text =
      '🟢 Новая заявка с сайта\n\n' +
      '🏪 Магазин / бренд:\n' + shop + '\n\n' +
      '📞 Контакт:\n' + contact;

    try {
      const tgRes = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: CHAT_ID, text, disable_web_page_preview: true }),
      });
      if (!tgRes.ok) {
        const errText = await tgRes.text();
        console.error('Telegram error', tgRes.status, errText);
        return send(res, 502, { ok: false, error: 'telegram_failed' });
      }
      return send(res, 200, { ok: true });
    } catch (e) {
      console.error('Telegram unreachable', e);
      return send(res, 502, { ok: false, error: 'telegram_unreachable' });
    }
  });
});

if (!BOT_TOKEN || !CHAT_ID) {
  console.warn('WARNING: BOT_TOKEN and/or CHAT_ID are not set. Set them in Railway -> Variables.');
}

server.listen(PORT, () => console.log('lead-bot listening on port', PORT));
