import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { openDb } from '../src/db.js';
import { createApp } from '../src/app.js';
import { seed } from '../src/seed.js';
import { loadConfig } from '../src/config.js';

let server, base, db;
before(async () => {
  db = openDb(':memory:'); seed(db);
  const config = { ...loadConfig({}), baseUrl: 'http://x', secret: 's3cret' };
  server = createServer(createApp({ db, config }));
  await new Promise((r) => server.listen(0, r));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());

const jar = () => { const c = {}; return {
  async req(path, { method = 'GET', form } = {}) {
    const res = await fetch(base + path, { method, redirect: 'manual',
      headers: { cookie: Object.entries(c).map(([k, v]) => `${k}=${v}`).join('; '), ...(form ? { 'content-type': 'application/x-www-form-urlencoded' } : {}) },
      body: form ? new URLSearchParams(form).toString() : undefined });
    for (const sc of res.headers.getSetCookie()) { const [kv] = sc.split(';'); const i = kv.indexOf('='); const v = kv.slice(i + 1); v ? (c[kv.slice(0, i)] = v) : delete c[kv.slice(0, i)]; }
    return { status: res.status, loc: res.headers.get('location'), text: await res.text(), headers: res.headers };
  } }; };

test('páginas públicas responden con cabeceras de seguridad', async () => {
  const u = jar();
  for (const p of ['/', '/ofertas', '/ofertas/1', '/actividades', '/logros', '/boletin', '/privacidad', '/registro', '/puesto', '/admin']) {
    const r = await u.req(p); assert.equal(r.status, 200, p);
  }
  const r = await u.req('/');
  assert.match(r.headers.get('content-security-policy'), /default-src 'self'/);
  assert.match(r.text, /Prototipo/);
  assert.equal((await u.req('/no-existe')).status, 404);
  assert.equal((await u.req('/styles.css')).status, 200);
});

test('recorrido completo: alta → carnet → canje en el puesto → baja del boletín', async () => {
  const socio = jar();
  let r = await socio.req('/registro', { method: 'POST', form: { nombre: 'Ana', email: 'ana@example.org', acepta: '1', boletin: '1' } });
  assert.equal(r.status, 303); assert.match(r.loc, /^\/carnet/);
  r = await socio.req('/carnet');
  assert.equal(r.status, 200); assert.match(r.text, /<svg/); 
  const numero = /NA-[A-Z2-9]{6}/.exec(r.text)[0];

  const puesto = jar();
  r = await puesto.req(`/s/${numero}`); assert.match(r.loc, /\/puesto\/panel/);
  r = await puesto.req(`/puesto/panel?numero=${numero}`); assert.equal(r.status, 303); assert.match(r.loc, /^\/puesto\?next=/);
  r = await puesto.req('/puesto', { method: 'POST', form: { puesto: '1', codigo: 'mal' } }); assert.equal(r.status, 401);
  r = await puesto.req('/puesto', { method: 'POST', form: { puesto: '1', codigo: 'puesto-1', next: `/puesto/panel?numero=${numero}` } }); assert.equal(r.status, 303);
  r = await puesto.req(`/puesto/panel?numero=${numero}`); assert.match(r.text, /Registrar canje/); assert.match(r.text, /Ana/);
  r = await puesto.req('/puesto/canje', { method: 'POST', form: { numero, oferta: '1' } }); assert.match(r.loc, /hecho=/);
  r = await puesto.req('/puesto/canje', { method: 'POST', form: { numero, oferta: '1' } }); assert.match(r.loc, /error=repetido/);
  r = await puesto.req('/puesto/canje', { method: 'POST', form: { numero, oferta: '2' } }); assert.match(r.loc, /error=no_es_de_este_puesto/);

  const { token_baja } = db.prepare('SELECT token_baja FROM boletin').get();
  assert.equal((await socio.req('/boletin/baja/invalido')).status, 404);
  assert.equal((await socio.req(`/boletin/baja/${token_baja}`, { method: 'POST', form: {} })).status, 200);
  assert.ok(db.prepare('SELECT baja_fecha FROM boletin').get().baja_fecha);
});

test('el nombre se escapa (XSS) y el correo duplicado no revela al socio', async () => {
  const u = jar();
  const r = await u.req('/registro', { method: 'POST', form: { nombre: '<script>alert(1)</script>', email: 'xss@example.org', acepta: '1' } });
  assert.equal(r.status, 303);
  const c = await u.req('/carnet');
  assert.ok(!c.text.includes('<script>alert(1)'), 'sin script sin escapar');
  assert.match(c.text, /&lt;script&gt;/);
  const d = await jar().req('/registro', { method: 'POST', form: { nombre: 'Otro', email: 'XSS@example.org', acepta: '1' } });
  assert.equal(d.status, 200); assert.doesNotMatch(d.text, /NA-[A-Z2-9]{6}|alert/); assert.match(d.text, /Revisa tu correo/);
});

test('panel de gestión: protegido, crea indicador con fuente y rechaza CSRF', async () => {
  const a = jar();
  let r = await a.req('/admin/ofertas'); assert.equal(r.status, 303);
  r = await a.req('/admin', { method: 'POST', form: { password: 'mal' } }); assert.equal(r.status, 401);
  r = await a.req('/admin', { method: 'POST', form: { password: 'demo-admin' } }); assert.equal(r.status, 303);
  r = await a.req('/admin/indicadores', { method: 'POST', form: { nombre: 'n', valor: '1', fuente: '', periodo: 'p', tipo: 'observado' } });
  assert.match(decodeURIComponent(r.loc), /fuente y periodo/);
  r = await a.req('/admin/indicadores', { method: 'POST', form: { nombre: 'Prueba', valor: '1', fuente: 'F', periodo: 'P', tipo: 'estimado' } });
  assert.match(r.loc, /ok=/);
  const res = await fetch(base + '/admin/salir', { method: 'POST', headers: { origin: 'https://evil.example' } });
  assert.equal(res.status, 403);
});
