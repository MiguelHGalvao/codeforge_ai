import { SYSTEM_PROMPT, MODE_PROMPTS } from './prompt.js';

export const LIMITS = Object.freeze({ body: 52000, message: 8000, history: 8, context: 24000, output: 1600 });
export const QUOTA_SQL = `INSERT INTO quota (day, scope, subject, used) VALUES (?, ?, ?, 1)
  ON CONFLICT(day, scope, subject) DO UPDATE SET used = quota.used + 1 WHERE quota.used < ?
  RETURNING used`;
const headers = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };
const json = (value, status = 200, extra = {}) => new Response(JSON.stringify(value), { status, headers: { ...headers, ...extra } });
const fail = (code, status) => json({ error: code }, status);
const modes = Object.keys(MODE_PROMPTS);
const positive = (v, fallback, max) => { const n = Number(v); return Number.isSafeInteger(n) && n > 0 ? Math.min(n, max) : fallback; };
const present = e => Boolean(e.TURNSTILE_SECRET && e.TURNSTILE_SITE_KEY && e.QUOTA_HASH_SECRET && e.DB && e.TURNSTILE_HOSTNAME);
// Fail closed until the operator has documented provider eligibility and legal review.
const approved = e => e.GROQ_ACCESS_APPROVED === 'true';
export const PRIVACY_VERSION = '2027-01-01';
const validKey = key => typeof key === 'string' && /^[A-Za-z0-9_-]{20,256}$/.test(key);

export function validatePayload(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null;
  const { message, history = [], token, mode = 'general', funding = 'shared' } = body;
  if (funding !== 'shared' && funding !== 'personal') return null;
  if (typeof message !== 'string' || !message.trim() || message.length > LIMITS.message || typeof token !== 'string' || !token || token.length > 2048 || !modes.includes(mode)) return null;
  if (!Array.isArray(history) || history.length > LIMITS.history || history.length % 2 !== 0) return null;
  let chars = message.length;
  const sanitized = [];
  for (const [i, item] of history.entries()) {
    if (!item || item.role !== (i % 2 ? 'assistant' : 'user') || typeof item.content !== 'string' || !item.content.trim() || item.content.length > LIMITS.message) return null;
    chars += item.content.length;
    if (chars > LIMITS.context) return null;
    sanitized.push({ role: item.role, content: item.content });
  }
  return { message: message.trim(), history: sanitized, token, mode, funding };
}

async function limitedJSON(request) {
  const length = request.headers.get('Content-Length');
  if (length && Number(length) > LIMITS.body) throw new Error('too_large');
  if (!request.body) throw new Error('invalid');
  const reader = request.body.getReader();
  let bytes = 0; const chunks = [];
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > LIMITS.body) { await reader.cancel(); throw new Error('too_large'); }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  const data = new Uint8Array(bytes); let offset = 0;
  for (const chunk of chunks) { data.set(chunk, offset); offset += chunk.length; }
  return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(data));
}

async function subjectHash(secret, ip, day) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${day}|${ip}`));
  return Array.from(new Uint8Array(sig), b => b.toString(16).padStart(2, '0')).join('');
}

async function reserve(db, day, scope, subject, limit) {
  const result = await db.prepare(QUOTA_SQL).bind(day, scope, subject, limit).first();
  return Boolean(result && result.used);
}

export async function handleRequest(request, env, fetcher = fetch, now = new Date()) {
  const url = new URL(request.url);
  if (url.pathname === '/api/config') {
    if (request.method !== 'GET') return fail('method_not_allowed', 405);
    const ready = present(env) && approved(env);
    return json({ ready, legalReviewPending: !approved(env), privacyVersion: PRIVACY_VERSION, sharedAvailable: ready && Boolean(env.GROQ_API_KEY), personalAvailable: ready, sharedDailyLimit: positive(env.DAILY_GLOBAL_LIMIT, 150, 1000), siteKey: ready ? env.TURNSTILE_SITE_KEY : '', maxMessage: LIMITS.message });
  }
  if (url.pathname !== '/api/chat') {
    if (url.pathname.startsWith('/api/')) return fail('not_found', 404);
    return env.ASSETS ? env.ASSETS.fetch(request) : fail('not_found', 404);
  }
  if (request.method !== 'POST') return fail('method_not_allowed', 405);
  if (request.headers.get('Origin') !== url.origin || !request.headers.get('Content-Type')?.toLowerCase().startsWith('application/json')) return fail('invalid_origin_or_content_type', 403);
  if (!approved(env)) return fail('launch_review_pending', 503);
  if (!present(env)) return fail('not_configured', 503);
  let payload;
  try { payload = validatePayload(await limitedJSON(request)); }
  catch (e) { return fail(e.message === 'too_large' ? 'payload_too_large' : 'invalid_payload', e.message === 'too_large' ? 413 : 400); }
  if (!payload) return fail('invalid_payload', 400);
  if (request.headers.get('X-PyOrbe-Privacy-Version') !== PRIVACY_VERSION) return fail('privacy_notice_required', 428);
  const personal = payload.funding === 'personal';
  const suppliedKey = request.headers.get('X-PyOrbe-Provider-Key');
  if (personal && !validKey(suppliedKey)) return fail('invalid_personal_key', 400);
  if (!personal && suppliedKey !== null) return fail('invalid_payload', 400);
  if (!personal && !env.GROQ_API_KEY) return fail('shared_unavailable', 503);
  const providerKey = personal ? suppliedKey : env.GROQ_API_KEY;
  const ip = request.headers.get('CF-Connecting-IP');
  if (!ip) return fail('verification_unavailable', 503);
  try {
    const verification = await fetcher('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ secret: env.TURNSTILE_SECRET, response: payload.token, remoteip: ip }),
      signal: AbortSignal.timeout(10000),
    });
    if (!verification.ok) return fail('verification_unavailable', 503);
    const result = await verification.json();
    if (!result.success || result.hostname !== env.TURNSTILE_HOSTNAME || result.action !== 'chat') return fail('verification_failed', 403);
  } catch { return fail('verification_unavailable', 503); }

  // Atomic conditional reservations prevent concurrent calls from exceeding a day's cap.
  // Reservations are intentionally not refunded on provider failure (fail closed).
  const day = now.toISOString().slice(0, 10);
  const maxIp = positive(env.DAILY_IP_LIMIT, 15, 100);
  const maxGlobal = positive(env.DAILY_GLOBAL_LIMIT, 150, 1000);
  try {
    const subject = await subjectHash(env.QUOTA_HASH_SECRET, ip, day);
    if (personal) {
      // Independent per-minute infrastructure protection, no shared daily quota.
      const minute = now.toISOString().slice(0, 16);
      if (!await reserve(env.DB, minute, 'ip', subject, 10)) return fail('personal_rate_limit', 429);
      if (!await reserve(env.DB, minute, 'global', 'all', 60)) return fail('personal_rate_limit', 429);
    } else {
      if (!await reserve(env.DB, day, 'ip', subject, maxIp)) return fail('visitor_limit', 429);
      if (!await reserve(env.DB, day, 'global', 'all', maxGlobal)) return fail('daily_limit', 429);
    }
  } catch { return fail('quota_unavailable', 503); }

  try {
    const messages = [{ role: 'system', content: `${SYSTEM_PROMPT}\n\nModo de atendimento: ${MODE_PROMPTS[payload.mode]}` }, ...payload.history, { role: 'user', content: payload.message }];
    const completion = await fetcher('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST', headers: { Authorization: `Bearer ${providerKey}`, 'Content-Type': 'application/json' }, redirect: 'error',
      body: JSON.stringify({ model: env.GROQ_MODEL || 'openai/gpt-oss-20b', messages, temperature: 0.4, max_completion_tokens: LIMITS.output, stream: false, reasoning_effort: 'low', reasoning_format: 'hidden' }),
      signal: AbortSignal.timeout(30000),
    });
    if (completion.status === 429) return fail('provider_limit', 503);
    if (personal && (completion.status === 401 || completion.status === 403)) return fail('invalid_personal_key', 401);
    if (!completion.ok) return fail('provider_unavailable', 502);
    const data = await completion.json();
    const content = data.choices?.[0]?.message?.content;
    if (typeof content !== 'string' || !content.trim()) return fail('empty_response', 502);
    return json({ answer: content.replaceAll(providerKey, '[redacted]').slice(0, 16000), truncated: data.choices?.[0]?.finish_reason === 'length' });
  } catch { return fail('provider_unavailable', 502); }
}

export default {
  fetch: handleRequestWrapper,
  async scheduled(_controller, env) {
    // Counters contain no messages or raw IPs. Delete old daily pseudonyms.
    if (env.DB) await env.DB.prepare("DELETE FROM quota WHERE day < date('now', '-2 days')").run();
  },
};
function handleRequestWrapper(request, env) { return handleRequest(request, env); }
