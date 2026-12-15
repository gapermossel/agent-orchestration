// Draftaye sign-in throttling (excerpt). Copied from the Draftaye source,
// src/lib/ratelimit.js: the fixed-window rate limiter and the sign-in throttling
// (per account+IP/device lock, account-wide slowdown, proof of work, known
// devices). The key-erasure helper at the end of the source file is left out.
//
// Added so this file can be read and imported on its own (everything else is the
// source text): this header, and the helpers `enc`, `randomToken`, `base64url`,
// `hex` and `sha256Hex`, copied from src/lib/util.js, in place of the source's
// import line. HttpError is a minimal stand-in for the class in src/lib/util.js.

class HttpError extends Error {
  constructor(status, code, message, extra = {}) { super(message); this.status = status; this.code = code; Object.assign(this, extra); }
}

// --- helpers copied from src/lib/util.js ---
export const enc = new TextEncoder();
export function randomToken(bytes = 24) {
  const b = crypto.getRandomValues(new Uint8Array(bytes));
  return base64url(b);
}
export function base64url(bytes) {
  let s = '';
  for (const x of bytes) s += String.fromCharCode(x);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function hex(buf) {
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function sha256Hex(input) {
  const data = typeof input === 'string' ? enc.encode(input) : input;
  return hex(await crypto.subtle.digest('SHA-256', data));
}

// --- from src/lib/ratelimit.js ---
export const LIMITS = {
  login: { limit: 10, windowSec: 900 },
  signup: { limit: 5, windowSec: 3600 },
  respond: { limit: 10, windowSec: 3600 },
  comment: { limit: 10, windowSec: 3600 },
  view: { limit: 60, windowSec: 600 },
  write: { limit: 240, windowSec: 60 },
  pdf: { limit: 30, windowSec: 300 },
  page: { limit: 120, windowSec: 600 }, // GET /q/:token (share page) per token + IP
  password: { limit: 10, windowSec: 900 }, // Password change attempts per user
  forgot: { limit: 5, windowSec: 3600 }, // Reset requests per IP (flagged off until email is approved)
};

export async function rateLimit(env, bucket, id) {
  const cfg = LIMITS[bucket];
  const windowSec = Math.max(60, cfg.windowSec);
  const win = Math.floor(Date.now() / 1000 / windowSec);
  const key = `rl:${bucket}:${id}:${win}`;
  const cur = parseInt((await env.KV.get(key)) || '0', 10);
  if (cur >= cfg.limit) {
    throw new HttpError(429, 'rate_limited', 'Too many requests', { retry_after: windowSec });
  }
  await env.KV.put(key, String(cur + 1), { expirationTtl: windowSec + 60 });
}

// ---------- Sign-in throttling (a stranger who knows an e-mail address cannot lock the owner out) ----
// 1. Per (account + IP) lock, or (account + device) for a browser that signed in to that account before: after
//    LOCK_AFTER consecutive failures from that IP/device, each further failure locks that pair for 1, 2, 4 ... 60
//    minutes. Other IPs and the owner's known device are not affected.
// 2. Known device: a random cookie (qb_dev) set at every successful sign-in; KV keeps only its SHA-256, bound to the user
//    and the account's e-mail. It does not sign anyone in (the password is still needed); it only means failures from
//    other places never throttle this browser.
// 3. Account-wide slowdown, never a lock: when an address collects SLOW_AFTER failures across all IPs (24 h window),
//    sign-ins to it from unknown devices must carry a small proof of work (SHA-256 with N leading zero bits, solved by
//    the browser in about a second, N growing with the failures), which makes a distributed guessing run expensive
//    while the owner still gets in. No CAPTCHA (a hosted CAPTCHA such as Cloudflare Turnstile is a future option).
// All keys are hashes of the address typed, whether or not an account exists, so no answer reveals an account.
export const LOCK_AFTER = 5;
export const LOCK_BASE_SEC = 60;
export const LOCK_MAX_SEC = 3600;
const LOCK_KEEP_SEC = 24 * 3600; // failures are forgotten a day after the last one
export const SLOW_AFTER = 10; // account-wide failures before the proof of work is required
export const POW_BASE_BITS = 14; // ~16k hashes (well under a second in a browser)
export const POW_MAX_BITS = 18; // ~260k hashes (a few seconds)
const POW_TTL = 300;
export const DEVICE_COOKIE = 'qb_dev';
export const DEVICE_TTL = 180 * 24 * 3600;

const acctHash = (email) => sha256Hex(`login:${String(email || '').toLowerCase()}`);
/** Account-wide failure counter key (also the prefix of every per-pair lock key of the address). */
export const lockKey = async (email) => `lock:${await acctHash(email)}`;
/** The (account + IP) or (account + device) lock key. */
export const pairKey = async (email, where) => `${await lockKey(email)}:${(await sha256Hex(`where:${where}`)).slice(0, 32)}`;

export function lockSeconds(fails) {
  if (fails < LOCK_AFTER) return 0;
  return Math.min(LOCK_MAX_SEC, LOCK_BASE_SEC * 2 ** (fails - LOCK_AFTER));
}
export function powBits(fails) {
  if (fails < SLOW_AFTER) return 0;
  return Math.min(POW_MAX_BITS, POW_BASE_BITS + Math.floor((fails - SLOW_AFTER) / 20));
}

/** Throws 429 login_locked while this (account + IP/device) pair is locked. */
export async function checkLock(env, email, where) {
  const rec = await env.KV.get(await pairKey(email, where), 'json');
  if (rec && rec.until && rec.until > Date.now()) {
    const retry = Math.ceil((rec.until - Date.now()) / 1000);
    throw new HttpError(429, 'login_locked', 'Too many sign-in attempts. Try again later.', { retry_after: retry });
  }
}

/** Records one failed sign-in for the pair and for the address (account-wide counter, slowdown only). */
export async function recordFailure(env, email, where) {
  const key = await pairKey(email, where);
  const rec = (await env.KV.get(key, 'json')) || { fails: 0, until: 0 };
  rec.fails += 1;
  const sec = lockSeconds(rec.fails);
  rec.until = sec ? Date.now() + sec * 1000 : 0;
  await env.KV.put(key, JSON.stringify(rec), { expirationTtl: LOCK_KEEP_SEC });
  const gk = await lockKey(email);
  const g = (await env.KV.get(gk, 'json')) || { fails: 0 };
  g.fails += 1;
  await env.KV.put(gk, JSON.stringify(g), { expirationTtl: LOCK_KEEP_SEC });
  return { pair: rec, account: g };
}

/** A successful sign-in clears its own pair and the account-wide counter. */
export async function clearFailures(env, email, where) {
  await env.KV.delete(await pairKey(email, where));
  await env.KV.delete(await lockKey(email));
}

export async function accountFailures(env, email) {
  return ((await env.KV.get(await lockKey(email), 'json')) || { fails: 0 }).fails;
}

// ---- proof of work ----
const leadingZeroBits = (hex) => { let n = 0; for (const ch of hex) { const v = parseInt(ch, 16); if (v === 0) { n += 4; continue; } n += Math.clz32(v) - 28; break; } return n; };
export async function newPowChallenge(env, email, bits) {
  const id = randomToken(16), salt = randomToken(16);
  await env.KV.put(`pow:${id}`, JSON.stringify({ salt, bits, a: await acctHash(email) }), { expirationTtl: POW_TTL });
  return { id, salt, bits };
}
/** True when `pow` = { id, nonce } solves a live, unused challenge issued for this address with >= bits. Single use. */
export async function checkPow(env, email, pow, bits) {
  if (!pow || typeof pow.id !== 'string' || pow.id.length > 64 || typeof pow.nonce !== 'string' || pow.nonce.length > 32) return false;
  const rec = await env.KV.get(`pow:${pow.id}`, 'json');
  if (!rec) return false;
  await env.KV.delete(`pow:${pow.id}`);
  if (rec.a !== (await acctHash(email)) || rec.bits < bits) return false;
  return leadingZeroBits(await sha256Hex(`${rec.salt}:${pow.nonce}`)) >= rec.bits;
}

// ---- known devices ----
/** When the device cookie belongs to this address: { user_id, where } (where = its throttling key part); else null. */
export async function knownDevice(env, token, email) {
  if (!token || token.length > 100) return null;
  const h = await sha256Hex(token);
  const rec = await env.KV.get(`dev:${h}`, 'json');
  return rec && rec.a === (await acctHash(email)) ? { user_id: rec.user_id, where: `dev:${h}` } : null;
}
export async function issueDevice(env, user, oldToken) {
  if (oldToken && oldToken.length <= 100) {
    const oh = await sha256Hex(oldToken);
    const old = await env.KV.get(`dev:${oh}`, 'json');
    if (old) { await env.KV.delete(`dev:${oh}`); await env.KV.delete(`devu:${old.user_id}:${oh}`); }
  }
  const token = randomToken(32), h = await sha256Hex(token);
  await env.KV.put(`dev:${h}`, JSON.stringify({ user_id: user.id, a: await acctHash(user.email), created: Date.now() }), { expirationTtl: DEVICE_TTL });
  await env.KV.put(`devu:${user.id}:${h}`, '1', { expirationTtl: DEVICE_TTL }); // index so erasure can remove them
  return token;
}
export function deviceCookie(token, secure) {
  return `${DEVICE_COOKIE}=${encodeURIComponent(token)}; Path=/api/auth; HttpOnly; SameSite=Lax; Max-Age=${DEVICE_TTL}${secure ? '; Secure' : ''}`;
}

