import { randomInt } from 'node:crypto';
import { now } from '../db.js';
import { token } from '../security.js';
import { logEvent } from './events.js';
import { EMAIL_RE, normalizeEmail, subscribe } from './newsletter.js';

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // sin 0/O/1/I para dictarlo sin errores
const newNumber = () => 'NA-' + Array.from({ length: 6 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');
export const NUMBER_RE = /^NA-[A-Z2-9]{6}$/;

export function validateMember({ nombre, email, acepta }, { emailRequired = true } = {}) {
  const errors = {};
  const n = String(nombre ?? '').trim();
  const e = normalizeEmail(email);
  if (n.length < 2 || n.length > 60) errors.nombre = 'Escribe tu nombre o un alias (2 a 60 caracteres).';
  if (e ? !EMAIL_RE.test(e) || e.length > 120 : emailRequired) errors.email = 'Escribe un correo válido.';
  if (!acepta) errors.acepta = 'Necesitamos que aceptes las condiciones para crear tu carnet.';
  return { errors, nombre: n, email: e || null };
}

function insertMember(db, { nombre, email, asistida }) {
  for (let i = 0; i < 5; i++) {
    try {
      const t = now();
      const r = db.prepare(
        'INSERT INTO socios (numero, nombre, email, token_acceso, alta_asistida, creado, consentimiento_fecha) VALUES (?,?,?,?,?,?,?)'
      ).run(newNumber(), nombre, email, token(), asistida ? 1 : 0, t, t);
      return getMember(db, Number(r.lastInsertRowid));
    } catch (err) {
      if (!/numero/.test(String(err.message))) throw err; // solo reintenta colisión de número
    }
  }
  throw new Error('No se pudo generar un número de socio');
}

/**
 * Alta de socio. Si el correo ya existe devuelve { ok: true, duplicate: true } sin revelar nada del socio.
 * El boletín es una casilla aparte: solo se suscribe si se marca expresamente.
 */
export function registerMember(db, input, opts = {}) {
  const { errors, nombre, email } = validateMember(input, { emailRequired: !opts.asistida });
  if (Object.keys(errors).length) return { ok: false, errors };
  if (email && db.prepare('SELECT 1 FROM socios WHERE email = ?').get(email)) return { ok: true, duplicate: true };
  const member = insertMember(db, { nombre, email, asistida: opts.asistida });
  logEvent(db, opts.asistida ? 'alta_asistida' : 'alta', member.id, member.numero);
  if (input.boletin && email) subscribe(db, email);
  return { ok: true, member };
}

export const getMember = (db, id) => db.prepare('SELECT * FROM socios WHERE id = ?').get(id);
export const getMemberByNumber = (db, n) =>
  db.prepare('SELECT * FROM socios WHERE numero = ? AND activo = 1').get(String(n ?? '').trim().toUpperCase());
export const getMemberByToken = (db, t) =>
  db.prepare('SELECT * FROM socios WHERE token_acceso = ? AND activo = 1').get(String(t ?? ''));

/** Enlace de acceso simulado: se guarda en la bandeja simulada, nunca se muestra a quien lo pide. */
export function requestAccessLink(db, rawEmail, baseUrl) {
  const email = normalizeEmail(rawEmail);
  const m = email && db.prepare('SELECT * FROM socios WHERE email = ? AND activo = 1').get(email);
  if (!m) return;
  db.prepare('INSERT INTO correos_simulados (para, asunto, enlace, fecha) VALUES (?,?,?,?)')
    .run(email, 'Tu enlace de acceso al pasaporte', `${baseUrl}/acceso/${m.token_acceso}`, now());
}

export const countMembers = (db) => db.prepare('SELECT COUNT(*) AS n FROM socios WHERE activo = 1').get().n;
