import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

export function makeSigner(secret) {
  const mac = (v) => createHmac('sha256', secret).update(v).digest('base64url');
  return {
    /** Firma "valor|expira" y lo devuelve como cadena segura para cookie. */
    sign(value, ttlSeconds = 60 * 60 * 8) {
      const payload = Buffer.from(`${value}|${Date.now() + ttlSeconds * 1000}`).toString('base64url');
      return `${payload}.${mac(payload)}`;
    },
    /** Devuelve el valor o null si la firma es incorrecta o caducó. */
    verify(signed) {
      if (typeof signed !== 'string' || !signed.includes('.')) return null;
      const [payload, sig] = signed.split('.');
      const expected = mac(payload);
      if (sig.length !== expected.length || !timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
      const decoded = Buffer.from(payload, 'base64url').toString();
      const i = decoded.lastIndexOf('|');
      if (i < 0 || Number(decoded.slice(i + 1)) < Date.now()) return null;
      return decoded.slice(0, i);
    },
  };
}

export const token = (bytes = 24) => randomBytes(bytes).toString('base64url');

export function hashSecret(secret) {
  const salt = randomBytes(16);
  return `${salt.toString('hex')}:${scryptSync(secret, salt, 32).toString('hex')}`;
}

export function checkSecret(secret, stored) {
  const [salt, hash] = String(stored).split(':');
  if (!salt || !hash) return false;
  const a = scryptSync(String(secret), Buffer.from(salt, 'hex'), 32);
  const b = Buffer.from(hash, 'hex');
  return a.length === b.length && timingSafeEqual(a, b);
}

export function safeEqual(a, b) {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && timingSafeEqual(x, y);
}

/** Limitador en memoria: true si la acción está permitida. */
export function makeRateLimiter() {
  const hits = new Map();
  return function allow(key, max, windowMs) {
    const t = Date.now();
    const recent = (hits.get(key) || []).filter((x) => t - x < windowMs);
    if (recent.length >= max) { hits.set(key, recent); return false; }
    recent.push(t);
    hits.set(key, recent);
    return true;
  };
}

export const SECURITY_HEADERS = {
  'Content-Security-Policy':
    "default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'same-origin',
  'X-Frame-Options': 'DENY',
  'Permissions-Policy': 'geolocation=(), camera=(), microphone=()',
};
