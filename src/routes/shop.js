import { html, field, fechaLarga } from '../html.js';
import { carnetView } from '../carnet.js';
import { listPuestos, getPuesto, listActiveOffers, hasRedeemed, redeemOffer } from '../modules/offers.js';
import { getMemberByNumber, registerMember, NUMBER_RE } from '../modules/members.js';
import { checkSecret } from '../security.js';

const MOTIVOS = { repetido: 'Este socio ya usó esta oferta.', no_vigente: 'La oferta no está vigente.', no_es_de_este_puesto: 'Esa oferta es de otro puesto.' };
const safeNext = (n) => (typeof n === 'string' && /^\/puesto(\/|\?|$)/.test(n) ? n : '/puesto/panel');

export function registerShop({ router, db, config, allow }) {
  const needPuesto = (ctx) => {
    if (!ctx.puestoId) { ctx.redirect(`/puesto?next=${encodeURIComponent(ctx.url.pathname + ctx.url.search)}`); return null; }
    return getPuesto(db, ctx.puestoId);
  };

  router.get('/puesto', (ctx) => {
    const next = ctx.url.searchParams.get('next') || '';
    ctx.page({ title: 'Acceso de puestos', main: html`<h1>Acceso de puestos</h1>
<p class="entradilla">Para comerciantes adheridos: comprueba el carnet de un socio y registra el canje de su oferta.</p>
<form method="post" action="/puesto" class="formulario">
<input type="hidden" name="next" value="${next}">
<div class="campo"><label for="puesto">Tu puesto</label><select id="puesto" name="puesto" required>${listPuestos(db).map((p) => html`<option value="${p.id}">${p.nombre} · ${p.mercado}</option>`)}</select></div>
${field({ name: 'codigo', label: 'Código del puesto', type: 'password', attrs: 'autocomplete="current-password"' })}
${config.demo ? html`<p class="nota">Demostración: el código de cada puesto es <code>puesto-N</code>, con N el número del puesto en la lista (1, 2, 3…).</p>` : ''}
<button class="boton" type="submit">Entrar</button></form>` });
  });

  router.post('/puesto', (ctx) => {
    const p = getPuesto(db, ctx.form.puesto);
    const ok = allow(`puesto:${ctx.ip}`, 8, 10 * 60_000) && p && checkSecret(ctx.form.codigo, p.codigo_hash);
    if (!ok) return ctx.page({ title: 'Acceso de puestos', main: html`<section class="vacio"><h1>No hemos podido entrar</h1><p>Revisa el puesto y el código. Tras varios intentos fallidos se bloquea unos minutos.</p><p><a class="boton" href="/puesto">Volver a intentarlo</a></p></section>` }, 401);
    ctx.setSession('s_puesto', `puesto:${p.id}`, 60 * 60 * 10);
    ctx.redirect(safeNext(ctx.form.next));
  });

  // Al escanear el QR de un socio con la cámara del móvil se abre esta dirección.
  router.get('/s/:numero', (ctx) => ctx.redirect(`/puesto/panel?numero=${encodeURIComponent(ctx.params.numero)}`));

  router.get('/puesto/panel', (ctx) => {
    const puesto = needPuesto(ctx); if (!puesto) return;
    const numero = (ctx.url.searchParams.get('numero') || '').trim().toUpperCase();
    const socio = numero ? getMemberByNumber(db, numero) : null;
    const hecho = ctx.url.searchParams.get('hecho'), error = ctx.url.searchParams.get('error');
    const ofertas = listActiveOffers(db).filter((o) => o.puesto_id === puesto.id);
    ctx.page({ title: 'Panel del puesto', main: html`
<h1>${puesto.nombre}</h1><p class="meta">${puesto.mercado} · <form class="en-linea" method="post" action="/puesto/salir"><button class="enlace" type="submit">Salir</button></form></p>
${hecho ? html`<p class="resumen ok" role="status">Canje registrado: ${hecho}.</p>` : ''}${error ? html`<p class="resumen error" role="alert">${MOTIVOS[error] || 'No se pudo registrar el canje.'}</p>` : ''}
<h2>Comprobar un socio</h2>
<form method="get" action="/puesto/panel" class="formulario">${field({ name: 'numero', label: 'Número de socio', value: numero, hint: 'Ejemplo: NA-K7M2QX. También puedes escanear su QR con la cámara del móvil.', attrs: 'autocapitalize="characters" autocomplete="off" maxlength="9"' })}<button class="boton" type="submit">Buscar</button></form>
${numero && !socio ? html`<p class="resumen error" role="alert">No hay ningún socio con el número ${numero}.</p>` : ''}
${socio ? html`<section class="ficha" aria-labelledby="socio"><h2 id="socio">${socio.nombre}</h2><p class="meta">Socio ${socio.numero} · desde ${fechaLarga(socio.creado)}</p>
<h3>Ofertas de tu puesto</h3>${ofertas.length ? html`<ul class="lista">${ofertas.map((o) => html`<li><strong>${o.titulo}</strong><span class="meta">${o.condiciones}</span>
${hasRedeemed(db, socio.id, o.id) ? html`<span class="etiqueta etiqueta-aviso">Ya usada</span>` : html`<form method="post" action="/puesto/canje"><input type="hidden" name="numero" value="${socio.numero}"><input type="hidden" name="oferta" value="${o.id}"><button class="boton" type="submit">Registrar canje</button></form>`}</li>`)}</ul>` : html`<p>Tu puesto no tiene ofertas vigentes.</p>`}</section>` : ''}
<h2>¿Alguien sin móvil?</h2><p><a class="boton boton-claro" href="/puesto/alta">Dar de alta e imprimir carnet</a></p>` });
  });

  router.post('/puesto/canje', (ctx) => {
    const puesto = needPuesto(ctx); if (!puesto) return;
    const socio = getMemberByNumber(db, ctx.form.numero);
    const back = (q) => ctx.redirect(`/puesto/panel?numero=${encodeURIComponent(ctx.form.numero || '')}&${q}`);
    if (!socio) return back('error=x');
    const r = redeemOffer(db, { socioId: socio.id, ofertaId: ctx.form.oferta, puestoId: puesto.id });
    return r.ok ? back(`hecho=${encodeURIComponent(r.offer.titulo)}`) : back(`error=${r.reason}`);
  });

  router.post('/puesto/salir', (ctx) => { ctx.clearSession('s_puesto'); ctx.redirect('/puesto'); });

  router.get('/puesto/alta', (ctx) => {
    if (!needPuesto(ctx)) return;
    ctx.page({ title: 'Alta asistida', main: html`<h1>Alta asistida</h1><p class="entradilla">Para quien no use móvil. El correo es opcional; el carnet se imprime y se entrega en mano.</p>
<form method="post" action="/puesto/alta" class="formulario" novalidate>${field({ name: 'nombre', label: 'Nombre o alias', attrs: 'maxlength="60"' })}${field({ name: 'email', label: 'Correo electrónico (opcional)', type: 'email', required: false })}
<div class="campo"><label class="casilla"><input type="checkbox" name="acepta" value="1" required><span>La persona ha sido informada de la <a href="/privacidad">política de privacidad</a> y acepta.</span></label></div>
<button class="boton" type="submit">Crear carnet</button></form>` });
  });

  router.post('/puesto/alta', (ctx) => {
    if (!needPuesto(ctx)) return;
    const r = registerMember(db, ctx.form, { asistida: true });
    if (!r.ok) return ctx.page({ title: 'Alta asistida', main: html`<h1>Alta asistida</h1><p class="resumen error" role="alert">${Object.values(r.errors).join(' ')}</p><p><a class="boton" href="/puesto/alta">Volver</a></p>` }, 400);
    if (r.duplicate) return ctx.page({ title: 'Alta asistida', main: html`<section class="vacio"><h1>Ese correo ya tiene carnet</h1><p>Pídele que acceda con su correo o dale de alta sin correo.</p><p><a class="boton" href="/puesto/alta">Volver</a></p></section>` });
    ctx.redirect(`/puesto/carnet/${r.member.numero}`);
  });

  router.get('/puesto/carnet/:numero', async (ctx) => {
    if (!needPuesto(ctx)) return;
    const m = NUMBER_RE.test(ctx.params.numero) ? getMemberByNumber(db, ctx.params.numero) : null;
    if (!m) return ctx.notFound();
    ctx.page({ title: 'Carnet para imprimir', bare: true, main: html`<div class="carnet-zona">${await carnetView(m, config.baseUrl)}<div class="carnet-acciones"><p>Carnet creado. Imprímelo y entrégalo a la persona.</p><p><button class="boton" type="button" data-print>Imprimir carnet</button> <a class="boton boton-claro" href="/puesto/panel">Volver al panel</a></p></div></div>` });
  });
}
