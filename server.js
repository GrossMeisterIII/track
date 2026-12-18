const express = require('express');
const geoip = require('geoip-lite');

const app = express();
app.set('trust proxy', true);
app.use(express.json());

const DESTINO = 'https://grossmeisteriii.github.io/DieOrden/';
const TG_TOKEN = process.env.TELEGRAM_TOKEN;
const TG_CHAT  = process.env.TELEGRAM_CHAT_ID;

// códigos de ejemplo -> cámbialos libres
const CANALES = {
  ig: 'Instagram (bio)',
  'bar-centro': 'Bar centro',
  flyer: 'Flyer repartido',
  google: 'Ficha de Google'
};

function ipDe(req) {
  return (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.ip || '';
}

async function avisar(texto) {
  if (!TG_TOKEN || !TG_CHAT) return;
  try {
    await fetch(`https://api.telegram.org/bot${TG_TOKEN}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: TG_CHAT, text: texto, disable_web_page_preview: true })
    });
  } catch (e) { /* si Telegram falla, no rompe la visita */ }
}

// --- acortador: /r/ig -> redirige con ?origen=ig ---
app.get('/r/:code', async (req, res) => {
  const code = String(req.params.code || '').toLowerCase().replace(/[^a-z0-9_-]/g, '');
  const ip = ipDe(req);
  const geo = geoip.lookup(ip) || {};
  const canal = CANALES[code] || code;

  if (code) {
    avisar(
      `CLIC en enlace\n` +
      `Canal: ${canal} (/r/${code})\n` +
      `Ciudad IP: ${geo.city || '?'}, ${geo.region || '?'} (${geo.country || '?'})\n` +
      `IP: ${ip}\n` +
      `Hora: ${new Date().toLocaleString('es-ES', { timeZone: 'Europe/Madrid' })}`
    );
  }

  res.redirect(302, DESTINO + (code ? '?origen=' + encodeURIComponent(code) : ''));
});

// --- lo que ya tenías: /track ---
app.post('/track', async (req, res) => {
  const ip = ipDe(req);
  const geo = geoip.lookup(ip) || {};
  const b = req.body || {};
  const canal = b.origen ? (CANALES[b.origen] || b.origen) : 'directo';
  const zonaIP = (geo.timezone || '').split('/').pop().replace(/_/g, ' ');

  const lineas = [
    'VISITA nueva',
    `Canal: ${canal}`,
    `Ciudad IP: ${geo.city || '?'}, ${geo.region || '?'} (${geo.country || '?'})`,
    `Zona horaria IP: ${zonaIP || '?'}`,
    `Zona dispositivo: ${b.tz || '?'}`,
    `Idioma: ${b.lang || '?'}`,
    `Referrer: ${b.ref || 'directo'}`,
    `Página: ${b.url || '?'}`,
    `Pantalla: ${b.screen || '?'}`,
    `IP: ${ip}`
  ];

  if (b.lat && b.lng) {
    lineas.push(`GPS: ${b.lat}, ${b.lng} (±${Math.round(b.acc || 0)}m)`);
  } else {
    lineas.push('GPS: no dado');
  }

  await avisar(lineas.join('\n'));
  res.json({ ok: true, ip, city: geo.city, region: geo.region, country: geo.country });
});

app.get('/', (req, res) => res.send('tracker ok'));

const PORT = process.env.PORT || 10000;
app.listen(PORT, () => console.log('Escuchando en ' + PORT));
