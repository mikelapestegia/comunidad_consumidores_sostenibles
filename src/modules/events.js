import { now } from '../db.js';

/** Registro de acciones (alta, canje, baja...). Base de los puntos y sellos de la fase 3. */
export function logEvent(db, tipo, socioId = null, referencia = null) {
  db.prepare('INSERT INTO eventos (tipo, socio_id, referencia, fecha) VALUES (?,?,?,?)').run(tipo, socioId, referencia, now());
}
