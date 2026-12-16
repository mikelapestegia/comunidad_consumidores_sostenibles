import { today } from '../db.js';

const TEXT = (v, max) => String(v ?? '').trim().slice(0, max);

export const listUpcoming = (db, date = today()) =>
  db.prepare('SELECT * FROM actividades WHERE activa = 1 AND substr(fecha,1,10) >= ? ORDER BY fecha').all(date);
export const listAllActivities = (db) => db.prepare('SELECT * FROM actividades ORDER BY fecha DESC').all();

export function createActivity(db, f) {
  const a = { titulo: TEXT(f.titulo, 100), descripcion: TEXT(f.descripcion, 400), lugar: TEXT(f.lugar, 100),
    fecha: TEXT(f.fecha, 16), como_participar: TEXT(f.como_participar, 200) };
  if (!a.titulo || !a.descripcion || !a.lugar || !a.como_participar) return { ok: false, error: 'Completa todos los campos.' };
  if (!/^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?$/.test(a.fecha)) return { ok: false, error: 'Revisa la fecha.' };
  db.prepare('INSERT INTO actividades (titulo, descripcion, lugar, fecha, como_participar) VALUES (?,?,?,?,?)')
    .run(a.titulo, a.descripcion, a.lugar, a.fecha, a.como_participar);
  return { ok: true };
}
export const setActivityActive = (db, id, activa) =>
  db.prepare('UPDATE actividades SET activa = ? WHERE id = ?').run(activa ? 1 : 0, Number(id));
