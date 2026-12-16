import { now } from '../db.js';
import { token } from '../security.js';
import { logEvent } from './events.js';

export const EMAIL_RE = /^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']{2,}$/;
export const normalizeEmail = (e) => String(e ?? '').trim().toLowerCase();

/** Suscripción voluntaria y separada del registro. Idempotente. */
export function subscribe(db, rawEmail) {
  const email = normalizeEmail(rawEmail);
  if (!EMAIL_RE.test(email) || email.length > 120) return { ok: false, error: 'Escribe un correo válido.' };
  const existing = db.prepare('SELECT id FROM boletin WHERE email = ?').get(email);
  if (existing) {
    db.prepare('UPDATE boletin SET baja_fecha = NULL, alta_fecha = CASE WHEN baja_fecha IS NULL THEN alta_fecha ELSE ? END WHERE id = ?').run(now(), existing.id);
  } else {
    db.prepare('INSERT INTO boletin (email, token_baja, alta_fecha) VALUES (?,?,?)').run(email, token(18), now());
  }
  logEvent(db, 'boletin_alta', null, null);
  return { ok: true };
}

export const findByUnsubToken = (db, t) =>
  db.prepare('SELECT * FROM boletin WHERE token_baja = ?').get(String(t ?? ''));

export function unsubscribe(db, t) {
  const row = findByUnsubToken(db, t);
  if (!row) return { ok: false };
  db.prepare('UPDATE boletin SET baja_fecha = ? WHERE id = ? AND baja_fecha IS NULL').run(now(), row.id);
  logEvent(db, 'boletin_baja', null, null);
  return { ok: true };
}

export const countSubscribers = (db) =>
  db.prepare('SELECT COUNT(*) AS n FROM boletin WHERE baja_fecha IS NULL').get().n;

/** Envío piloto simulado: guarda el borrador y a cuántas personas iría. No envía correo real. */
export function simulateSend(db, { asunto, cuerpo }) {
  const a = String(asunto ?? '').trim();
  const c = String(cuerpo ?? '').trim();
  if (!a || !c) return { ok: false, error: 'Escribe asunto y contenido.' };
  const n = countSubscribers(db);
  db.prepare('INSERT INTO envios_boletin (asunto, cuerpo, destinatarios, fecha) VALUES (?,?,?,?)').run(a, c, n, now());
  return { ok: true, destinatarios: n };
}
