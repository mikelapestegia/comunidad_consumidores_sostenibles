const TEXT = (v, max) => String(v ?? '').trim().slice(0, max);

export const listPublished = (db) => db.prepare('SELECT * FROM indicadores WHERE publicado = 1 ORDER BY tipo, id').all();
export const listAllIndicators = (db) => db.prepare('SELECT * FROM indicadores ORDER BY id DESC').all();

/** Todo indicador exige fuente y periodo; el tipo distingue lo observado de las estimaciones. */
export function createIndicator(db, f) {
  const i = { nombre: TEXT(f.nombre, 100), valor: TEXT(f.valor, 40), fuente: TEXT(f.fuente, 150),
    periodo: TEXT(f.periodo, 60), tipo: f.tipo };
  if (!i.nombre || !i.valor) return { ok: false, error: 'Indica nombre y valor.' };
  if (!i.fuente || !i.periodo) return { ok: false, error: 'Todo indicador necesita fuente y periodo.' };
  if (!['observado', 'estimado'].includes(i.tipo)) return { ok: false, error: 'Indica si es observado o estimado.' };
  db.prepare('INSERT INTO indicadores (nombre, valor, fuente, periodo, tipo) VALUES (?,?,?,?,?)')
    .run(i.nombre, i.valor, i.fuente, i.periodo, i.tipo);
  return { ok: true };
}
export const setIndicatorPublished = (db, id, p) =>
  db.prepare('UPDATE indicadores SET publicado = ? WHERE id = ?').run(p ? 1 : 0, Number(id));
