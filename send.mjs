// Будит устройства Shopify Desk в моменты напоминаний.
// В devices/*.json — только адрес подписки и моменты времени; текст напоминаний хранится на самих устройствах.
import fs from 'node:fs';
import webpush from 'web-push';

webpush.setVapidDetails('mailto:noreply@shopify-desk.app', process.env.VAPID_PUBLIC || 'BGxwC_sY7d_T3xn5Afmx9G0w9lsq_cBO2-saDGCSC9i4HEaNbzNTmJbf2d676zpvCTnBPJh9gGKEUDc6IP3zxoA', process.env.VAPID_PRIVATE);
const LEAD = 12 * 60e3;               // будим чуть раньше: cron GitHub может запаздывать
const now = Date.now();
let state = {}; try { state = JSON.parse(fs.readFileSync('state.json', 'utf8')); } catch (e) {}
const last = Math.max(state.last || 0, now - 6 * 3600e3);
let changed = false, sent = 0;

for (const f of (fs.existsSync('devices') ? fs.readdirSync('devices') : []).filter(f => f.endsWith('.json'))) {
  const file = 'devices/' + f; let d;
  try { d = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { continue; }
  const due = (d.times || []).filter(t => t > last + LEAD && t <= now + LEAD);
  if (!due.length || !d.sub) continue;
  try {
    await webpush.sendNotification(d.sub, null, { TTL: 3600, urgency: 'high' });
    sent++; console.log('ok', f, due.length);
  } catch (e) {
    console.log('fail', f, e.statusCode);
    if (e.statusCode === 404 || e.statusCode === 410) { fs.unlinkSync(file); changed = true; }
  }
}
if (sent || changed) { state.last = now; fs.writeFileSync('state.json', JSON.stringify(state)); }
console.log('sent', sent);
