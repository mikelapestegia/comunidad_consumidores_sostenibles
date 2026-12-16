import { openDb } from './db.js';
import { hashSecret } from './security.js';
import { loadConfig } from './config.js';
import { fileURLToPath } from 'node:url';

/** Datos ficticios para el prototipo. Idempotente: no hace nada si ya hay puestos. */
export function seed(db) {
  if (db.prepare('SELECT COUNT(*) n FROM puestos').get().n) return false;
  const puestos = [['Frutas Marisol', 'Mercado de Santo Domingo'], ['Pescadería La Ría', 'Mercado del Ensanche'], ['Huerta de Ribera', 'Mercado de Ermitagaña'], ['Quesos del Roncal', 'Mercado de Santo Domingo']];
  puestos.forEach(([n, m], i) => db.prepare('INSERT INTO puestos (nombre, mercado, codigo_hash) VALUES (?,?,?)').run(n, m, hashSecret(`puesto-${i + 1}`)));
  const y = new Date().getFullYear();
  const o = db.prepare('INSERT INTO ofertas (puesto_id, titulo, descripcion, condiciones, desde, hasta) VALUES (?,?,?,?,?,?)');
  o.run(1, 'Un 10 % en fruta y verdura de temporada', 'Descuento en la fruta y verdura de temporada de Navarra.', 'Una vez por persona socia. Compra mínima de 5 €. Validación manual en el mostrador.', `${y}-01-01`, `${y + 1}-12-31`);
  o.run(2, 'Bolsa reutilizable de regalo', 'Una bolsa de tela al presentar tu carnet en tu primera compra.', 'Hasta fin de existencias. Una por persona socia.', `${y}-01-01`, `${y + 1}-12-31`);
  o.run(3, 'Caja de verduras de proximidad con 2 € menos', 'Caja de verduras de huertas de la Ribera a precio reducido.', 'Encargo con dos días de antelación. Una por persona y mes.', `${y}-01-01`, `${y + 1}-12-31`);
  const a = db.prepare('INSERT INTO actividades (titulo, descripcion, lugar, fecha, como_participar) VALUES (?,?,?,?,?)');
  a.run('Taller: cocinar de aprovechamiento', 'Recetas para dar una segunda vida a lo que sobra en la nevera, con productos del mercado.', 'Mercado del Ensanche, sala de actividades', `${y + 1}-02-14T18:00`, 'Inscripción en el puesto de información; plazas limitadas.');
  a.run('Charla: comer de temporada en Navarra', 'Calendario de productos de la huerta navarra y cómo planificar la compra.', 'Mercado de Santo Domingo', `${y + 1}-03-07T12:00`, 'Entrada libre hasta completar aforo.');
  a.run('Acompañamiento en la compra', 'Voluntariado vecinal para ayudar a personas mayores a hacer la compra en el mercado.', 'Mercado de Ermitagaña', `${y + 1}-03-21T10:30`, 'Escribe a Comiruña para sumarte como voluntaria o voluntario.');
  const i = db.prepare('INSERT INTO indicadores (nombre, valor, fuente, periodo, tipo) VALUES (?,?,?,?,?)');
  i.run('Personas asistentes a actividades', '86 personas (dato de ejemplo)', 'Registro de organizadores', 'Último trimestre', 'observado');
  i.run('Actividades realizadas', '4 (dato de ejemplo)', 'Registro de organizadores', 'Último trimestre', 'observado');
  return true;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const cfg = loadConfig();
  console.log(seed(openDb(cfg.dbPath)) ? 'Datos ficticios cargados.' : 'Ya había datos; no se ha cambiado nada.');
}
