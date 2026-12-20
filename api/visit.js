// Vercel serverless function: logs one visit per visitor IP into Supabase.
// The raw IP is never stored: it is HMAC-hashed with the service key, so a returning
// visitor maps to the same row (visit_count + 1) and a new IP creates a new row.
import { createHmac } from 'node:crypto';

const URL_ = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY;
const cut = (v, n = 300) => (typeof v === 'string' ? v.slice(0, n) : null);
const dec = (v) => { try { return v ? decodeURIComponent(v) : null; } catch { return v ?? null; } };

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  if (!URL_ || !KEY) return res.status(503).json({ error: 'visit logging not configured' });
  const h = req.headers;
  const ip = (h['x-forwarded-for'] || '').split(',')[0].trim() || h['x-real-ip'] || req.socket?.remoteAddress || 'unknown';
  const body = typeof req.body === 'object' && req.body ? req.body : {};
  const p = {
    country: cut(h['x-vercel-ip-country'], 8),
    region: cut(h['x-vercel-ip-country-region'], 16),
    city: cut(dec(h['x-vercel-ip-city']), 80),
    latitude: cut(h['x-vercel-ip-latitude'], 16),
    longitude: cut(h['x-vercel-ip-longitude'], 16),
    timezone: cut(body.timezone || h['x-vercel-ip-timezone'], 64),
    user_agent: cut(h['user-agent'], 400),
    language: cut(body.language || h['accept-language'], 80),
    referrer: cut(body.referrer, 400),
    screen: cut(body.screen, 40),
    platform: cut(body.platform, 80),
    last_path: cut(body.path, 200),
  };
  const ipHash = createHmac('sha256', KEY).update(ip).digest('hex');
  const r = await fetch(`${URL_}/rest/v1/rpc/log_visit`, {
    method: 'POST',
    headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ p_ip_hash: ipHash, p }),
  });
  if (!r.ok) return res.status(502).json({ error: 'log failed', status: r.status });
  return res.status(200).json({ ok: true, visits: await r.json() });
}
