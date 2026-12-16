import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openDb } from '../src/db.js';
import { makeSigner, hashSecret, checkSecret, makeRateLimiter } from '../src/security.js';
import { registerMember, getMemberByNumber } from '../src/modules/members.js';
import { createOffer, redeemOffer } from '../src/modules/offers.js';
import { subscribe, unsubscribe, countSubscribers, findByUnsubToken } from '../src/modules/newsletter.js';
import { createIndicator } from '../src/modules/indicators.js';

function setup() {
  const db = openDb(':memory:');
  db.prepare("INSERT INTO puestos (id,nombre,mercado,codigo_hash) VALUES (1,'Fruta Ana','Santo Domingo',?)").run(hashSecret('x'));
  db.prepare("INSERT INTO puestos (id,nombre,mercado,codigo_hash) VALUES (2,'Pescadería','Ensanche',?)").run(hashSecret('y'));
  return db;
}
const offer = (db, extra = {}) => createOffer(db, { puesto_id: 1, titulo: 'T', descripcion: 'D', condiciones: 'C', desde: '2026-01-01', hasta: '2026-12-31', ...extra });

test('firma: valida, rechaza manipulación y caducidad', () => {
  const s = makeSigner('k');
  const c = s.sign('admin');
  assert.equal(s.verify(c), 'admin');
  assert.equal(s.verify(c + 'x'), null);
  assert.equal(s.verify(s.sign('admin', -1)), null);
  assert.equal(makeSigner('otra').verify(c), null);
});
test('secretos con hash y limitador', () => {
  const h = hashSecret('abc');
  assert.ok(checkSecret('abc', h)); assert.ok(!checkSecret('abd', h));
  const allow = makeRateLimiter();
  assert.ok(allow('a', 2, 1000)); assert.ok(allow('a', 2, 1000)); assert.ok(!allow('a', 2, 1000));
});
test('alta: crea socio con número NA-XXXXXX y no suscribe al boletín por defecto', () => {
  const db = setup();
  const r = registerMember(db, { nombre: 'Ana', email: 'ana@example.org', acepta: 'on' });
  assert.match(r.member.numero, /^NA-[A-Z2-9]{6}$/);
  assert.equal(countSubscribers(db), 0);
  assert.equal(getMemberByNumber(db, r.member.numero.toLowerCase()).id, r.member.id);
});
test('alta: correo duplicado con otras mayúsculas no duplica ni revela', () => {
  const db = setup();
  registerMember(db, { nombre: 'Ana', email: 'ana@example.org', acepta: '1' });
  const r = registerMember(db, { nombre: 'Otra', email: ' ANA@Example.org ', acepta: '1' });
  assert.equal(r.duplicate, true); assert.equal(r.member, undefined);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM socios').get().n, 1);
});
test('alta: valida campos y exige aceptar condiciones', () => {
  const r = registerMember(setup(), { nombre: '', email: 'mal', acepta: '' });
  assert.deepEqual(Object.keys(r.errors).sort(), ['acepta', 'email', 'nombre']);
});
test('alta con boletín marcado suscribe; baja por token y token inválido', () => {
  const db = setup();
  registerMember(db, { nombre: 'Ana', email: 'ana@example.org', acepta: '1', boletin: '1' });
  assert.equal(countSubscribers(db), 1);
  const { token_baja } = db.prepare('SELECT token_baja FROM boletin').get();
  assert.equal(unsubscribe(db, 'nope').ok, false);
  assert.equal(unsubscribe(db, token_baja).ok, true);
  assert.equal(countSubscribers(db), 0);
  assert.ok(findByUnsubToken(db, token_baja).baja_fecha);
  subscribe(db, 'ana@example.org'); assert.equal(countSubscribers(db), 1);
});
test('canje: una vez por socio y oferta', () => {
  const db = setup(); offer(db);
  const { member } = registerMember(db, { nombre: 'Ana', email: 'a@example.org', acepta: '1' });
  const d = '2026-06-01';
  assert.equal(redeemOffer(db, { socioId: member.id, ofertaId: 1, puestoId: 1 }, d).ok, true);
  assert.equal(redeemOffer(db, { socioId: member.id, ofertaId: 1, puestoId: 1 }, d).reason, 'repetido');
});
test('canje: caducada, inactiva o de otro puesto se rechaza', () => {
  const db = setup(); offer(db);
  const { member } = registerMember(db, { nombre: 'Ana', email: 'a@example.org', acepta: '1' });
  assert.equal(redeemOffer(db, { socioId: member.id, ofertaId: 1, puestoId: 1 }, '2027-01-01').reason, 'no_vigente');
  assert.equal(redeemOffer(db, { socioId: member.id, ofertaId: 1, puestoId: 2 }, '2026-06-01').reason, 'no_es_de_este_puesto');
  db.prepare('UPDATE ofertas SET activa = 0').run();
  assert.equal(redeemOffer(db, { socioId: member.id, ofertaId: 1, puestoId: 1 }, '2026-06-01').reason, 'no_vigente');
});
test('oferta e indicador: validan fechas, fuente y periodo', () => {
  const db = setup();
  assert.equal(offer(db, { hasta: '2025-01-01' }).ok, false);
  assert.equal(createIndicator(db, { nombre: 'n', valor: '1', fuente: '', periodo: 'p', tipo: 'observado' }).ok, false);
  assert.equal(createIndicator(db, { nombre: 'n', valor: '1', fuente: 'f', periodo: 'p', tipo: 'inventado' }).ok, false);
  assert.equal(createIndicator(db, { nombre: 'n', valor: '1', fuente: 'f', periodo: 'p', tipo: 'estimado' }).ok, true);
});
