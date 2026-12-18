const express = require('express');
const geoip = require('geoip-lite');

const app = express();
app.set('trust proxy', true);
app.use(express.json());

const TOKEN   = process.env.TG_TOKEN;
const CHAT_ID = process.env.TG_CHAT_ID;
if (!TOKEN || !CHAT_ID) {
  console.error('Faltan TG_TOKEN o TG_CHAT_ID en Environment de Render');
}

// CORS: la web está en github.io y el server en onrender.com
app.use((req, res, next) => {
  res.set('Access-Control-Allow-Origin', '*');
  res.set('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  res.set('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

app.get('/', (req, res) => res.send('track ok'));

async function track(req, res) {
  let ip = (req.headers['x-forwarded-for'] || '').split(',')[0].trim()
        || req.socket.remoteAddress || '';
  if (ip.startsWith('::ffff:')) ip = ip.slice(7);

  let geo = null;
  if (ip && ip !== '::1' && !ip.startsWith('127.')) geo = geoip.lookup(ip);

  const ua = req.headers['user-agent'] || '';
  const lines = [
    'Visita nueva',
    'IP: ' + ip,
    'País: ' + (geo ? geo.country : '?'),
    'Región: ' + (geo && geo.region ? geo.region : '?'),
    'Ciudad: ' + (geo && geo.city ? geo.city : '?'),
    'Zona horaria: ' + (geo && geo.timezone ? geo.timezone : '?'),
    'Coords (aprox IP): ' + (geo && geo.ll ? geo.ll[0].toFixed(2) + ', ' + geo.ll[1].toFixed(2) : '?'),
    'UA: ' + ua.slice(0, 120)
  ];

  try {
    await fetch(`https://api.telegram.org/bot${TOKEN}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: CHAT_ID, text: lines.join('\n') })
    });
  } catch (e) {
    console.error('Telegram falló:', e.message);
  }

  res.json({ ok: true, ip, geo });
}

app.post('/track', track);
app.get('/track', track);

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log('listening on ' + PORT));
