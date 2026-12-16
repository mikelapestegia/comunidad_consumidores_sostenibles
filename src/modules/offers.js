import { now, today } from '../db.js';
import { logEvent } from './events.js';

const TEXT = (v, max) => String(v ?? '').trim().slice(0, max);
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const BASE = `SELECT o.*, p.nombre AS puesto, p.mercado FROM ofertas o JOIN puestos p ON p.id = o.puesto_id`;

export const listPuestos = (db) => db.prepare('SELECT id, nombre, mercado FROM puestos ORDER BY mercado, nombre').all();
export const getPuesto = (db, id) => db.prepare('SELECT id, nombre, mercado, codigo_hash FROM puestos WHERE id = ?').get(Number(id));

export const listActiveOffers = (db, date = today()) =>
  db.prepare(`${BASE} WHERE o.activa = 1 AND o.desde <= ? AND o.hasta >= ? ORDER BY o.hasta`).all(date, date);
export const listAllOffers = (db) => db.prepare(`${BASE} ORDER BY o.hasta DESC`).all();
export const getOffer = (db, id) => db.prepare(`${BASE} WHERE o.id = ?`).get(Number(id));

export function createOffer(db, f) {
  const o = { puesto_id: Number(f.puesto_id), titulo: TEXT(f.titulo, 100), descripcion: TEXT(f.descripcion, 400),
    condiciones: TEXT(f.condiciones, 400), desde: TEXT(f.desde, 10), hasta: TEXT(f.hasta, 10) };
  if (!o.titulo || !o.descripcion || !o.condiciones) return { ok: false, error: 'Completa título, descripción y condiciones.' };
  if (!DATE_RE.test(o.desde) || !DATE_RE.test(o.hasta) || o.hasta < o.desde) return { ok: false, error: 'Revisa las fechas de vigencia.' };
  if (!getPuesto(db, o.puesto_id)) return { ok: false, error: 'Elige un puesto.' };
  db.prepare('INSERT INTO ofertas (puesto_id, titulo, descripcion, condiciones, desde, hasta) VALUES (?,?,?,?,?,?)')
    .run(o.puesto_id, o.titulo, o.descripcion, o.condiciones, o.desde, o.hasta);
  return { ok: true };
}

export const setOfferActive = (db, id, activa) =>
  db.prepare('UPDATE ofertas SET activa = ? WHERE id = ?').run(activa ? 1 : 0, Number(id));

export const hasRedeemed = (db, socioId, ofertaId) =>
  !!db.prepare('SELECT 1 FROM canjes WHERE socio_id = ? AND oferta_id = ?').get(socioId, ofertaId);

/** Canje manual en el puesto: una vez por socio y oferta, solo en el puesto dueño y dentro de la vigencia. */
export function redeemOffer(db, { socioId, ofertaId, puestoId }, date = today()) {
  const offer = getOffer(db, ofertaId);
  if (!offer || offer.puesto_id !== Number(puestoId)) return { ok: false, reason: 'no_es_de_este_puesto' };
  if (!offer.activa || offer.desde > date || offer.hasta < date) return { ok: false, reason: 'no_vigente' };
  if (hasRedeemed(db, socioId, offer.id)) return { ok: false, reason: 'repetido' };
  db.prepare('INSERT INTO canjes (oferta_id, socio_id, puesto_id, fecha) VALUES (?,?,?,?)').run(offer.id, socioId, offer.puesto_id, now());
  logEvent(db, 'canje', socioId, String(offer.id));
  return { ok: true, offer };
}

export const countRedemptions = (db) => db.prepare('SELECT COUNT(*) AS n FROM canjes').get().n;
export const countParticipatingStalls = (db, date = today()) =>
  db.prepare('SELECT COUNT(DISTINCT puesto_id) AS n FROM ofertas WHERE activa = 1 AND desde <= ? AND hasta >= ?').get(date, date).n;
