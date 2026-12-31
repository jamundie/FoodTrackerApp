const http = require('node:http');

const PORT = 54399;

const OAT_PORRIDGE = {
  product_name: 'E2E Oat Porridge',
  brands: 'E2E Foods',
  nutriments: {
    'energy-kcal_100g': 370,
    proteins_100g: 11,
    carbohydrates_100g: 60,
    fat_100g: 7,
    fiber_100g: 9,
  },
};

const DETECTED_INGREDIENTS = [
  {
    name: 'E2E Rice',
    estimatedWeightG: 180,
    caloriesPer100g: 130,
    proteinPer100g: 2.7,
    carbsPer100g: 28,
    fatPer100g: 0.3,
    fiberPer100g: 0.4,
  },
];

const REPORT_TEXT =
  'E2E stub report. Your week looked steady. This is not medical advice, and correlation does not imply causation.';

const geminiReply = (text) => ({ candidates: [{ content: { parts: [{ text }] } }] });

function handleGemini(body) {
  const parts = JSON.parse(body).contents?.[0]?.parts ?? [];
  const isVision = parts.some((part) => part.inline_data);
  return geminiReply(isVision ? JSON.stringify(DETECTED_INGREDIENTS) : REPORT_TEXT);
}

function route(method, url, body) {
  const { pathname } = new URL(url, 'http://stub');
  if (method === 'GET' && pathname === '/health') return { ok: true };
  if (method === 'POST' && /^\/v1beta\/models\/[^/]+:generateContent$/.test(pathname)) {
    return handleGemini(body);
  }
  if (method === 'GET' && pathname === '/cgi/search.pl') {
    const query = new URL(url, 'http://stub').searchParams.get('search_terms') ?? '';
    return { products: /oat/i.test(query) ? [OAT_PORRIDGE] : [] };
  }
  return null;
}

/** `visionDelayMs` holds photo analysis open long enough for a flow to try to leave the screen. */
function createServer({ visionDelayMs = 0 } = {}) {
  return http.createServer((req, res) => {
    let body = '';
    req.on('data', (chunk) => (body += chunk));
    req.on('end', () => {
      const payload = route(req.method, req.url, body);
      res.statusCode = payload ? 200 : 404;
      res.setHeader('Content-Type', 'application/json');
      const delay = body.includes('"inline_data"') ? visionDelayMs : 0;
      setTimeout(
        () => res.end(JSON.stringify(payload ?? { error: `No stub for ${req.method} ${req.url}` })),
        delay,
      );
    });
  });
}

module.exports = { createServer, PORT, REPORT_TEXT };

if (require.main === module) {
  createServer({ visionDelayMs: 15000 }).listen(PORT, '0.0.0.0', () =>
    console.log(`e2e stub server on :${PORT}`),
  );
}
