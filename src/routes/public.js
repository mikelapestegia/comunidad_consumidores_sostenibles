import { html, raw, stamp, fechaLarga, hora, field } from '../html.js';
import { listActiveOffers, getOffer, hasRedeemed, countRedemptions, countParticipatingStalls } from '../modules/offers.js';
import { listUpcoming } from '../modules/activities.js';
import { listPublished } from '../modules/indicators.js';
import { subscribe, unsubscribe, findByUnsubToken, countSubscribers } from '../modules/newsletter.js';
import { countMembers } from '../modules/members.js';
import { today } from '../db.js';
import { carnetView } from '../carnet.js';

export const BOLETIN_TEXTO = 'Quiero recibir el boletín con noticias, actividades y resultados colectivos de los mercados.';

export function boletinForm({ error, email = '' } = {}) {
  return html`<form method="post" action="/boletin" class="formulario" novalidate>
    ${field({ name: 'email', label: 'Tu correo electrónico', type: 'email', value: email, error, attrs: 'autocomplete="email" inputmode="email"' })}
    <p class="ayuda">Solo usaremos tu correo para enviarte el boletín. Puedes darte de baja en cualquier momento desde un enlace en cada envío.</p>
    <button class="boton" type="submit">Suscribirme al boletín</button></form>`;
}

export function registerPublic({ router, db, allow }) {
  router.get('/', async (ctx) => {
    const ejemplo = await carnetView({ nombre: 'Lucía Ederra', numero: 'NA-7K2M9Q', creado: new Date().toISOString() }, ctx.config.baseUrl);
    const ofertas = listActiveOffers(db).slice(0, 3);
    const actividades = listUpcoming(db).slice(0, 2);
    ctx.page({ active: '/', main: html`
<section class="portada">
  <div class="portada-texto">
    <h1>Tu pasaporte de los mercados municipales</h1>
    <p class="entradilla">Hazte socia o socio de la comunidad de consumidores sostenibles. Un carnet en tu móvil, ventajas en los puestos adheridos y actividades para conocer mejor lo que comes.</p>
    <p class="acciones"><a class="boton" href="${ctx.socio ? '/carnet' : '/registro'}">${ctx.socio ? 'Ver mi carnet' : 'Crear mi carnet'}</a> <a class="boton boton-claro" href="/ofertas">Ver ofertas</a></p>
  </div>
  <div class="portada-carnet"><div class="carnet-ejemplo" aria-label="Ejemplo de carnet">${ejemplo}</div><p class="meta">Carnet de ejemplo con datos ficticios.</p></div>
</section>

<section aria-labelledby="como"><h2 id="como">Cómo funciona</h2>
  <ol class="pasos">
    <li><h3>Antes de comprar</h3><p>Escanea el QR del mercado y conoce qué ofrece el pasaporte.</p></li>
    <li><h3>En el puesto</h3><p>Crea tu carnet con tu correo y enséñalo en un puesto adherido. El comerciante comprueba tu oferta.</p></li>
    <li><h3>Después</h3><p>Consulta las actividades y, si quieres, recibe el boletín con los logros de la comunidad.</p></li>
  </ol></section>

<section aria-labelledby="ahora"><h2 id="ahora">Ahora en los mercados</h2>
  <div class="dos-col">
    <div><h3>Ofertas vigentes</h3>${ofertas.length ? html`<ul class="lista">${ofertas.map((o) => html`<li><a href="/ofertas/${o.id}">${o.titulo}</a><span class="meta">${o.puesto}<br>${o.mercado}</span></li>`)}</ul>` : html`<p>Aún no hay ofertas vigentes.</p>`}</div>
    <div><h3>Próximas actividades</h3>${actividades.length ? html`<ul class="lista">${actividades.map((a) => html`<li><a href="/actividades">${a.titulo}</a><span class="meta">${fechaLarga(a.fecha)}<br>${a.lugar}</span></li>`)}</ul>` : html`<p>Pronto publicaremos nuevas actividades.</p>`}</div>
  </div></section>

<section class="estado" aria-labelledby="estado"><h2 id="estado">Qué funciona en este prototipo</h2>
  <ul class="lista-estado">
    <li><strong>Funciona de verdad:</strong> alta, carnet con QR, ofertas, validación manual en el puesto, agenda, suscripción y baja del boletín, y panel de gestión.</li>
    <li><strong>Simulado:</strong> el envío de correos (se guardan en una bandeja de demostración) y todos los datos, que son ficticios.</li>
    <li><strong>Aún no incluido:</strong> puntos, pagos y notificaciones. Llegarán cuando se acuerde cómo verificarlos.</li>
  </ul></section>` });
  });

  router.get('/ofertas', (ctx) => {
    const ofertas = listActiveOffers(db);
    ctx.page({ title: 'Ofertas', active: '/ofertas', main: html`
<h1>Ofertas para socios</h1>
<p class="entradilla">Ventajas pactadas con los puestos. Se validan a mano en el mostrador: enseña tu carnet y el comerciante lo registra.</p>
${ofertas.length ? html`<ul class="tarjetas">${ofertas.map((o) => html`<li class="tarjeta">
  <h2><a href="/ofertas/${o.id}">${o.titulo}</a></h2><p>${o.descripcion}</p>
  <p class="meta">${o.puesto}<br>${o.mercado}<br>Hasta el ${fechaLarga(o.hasta)}</p>
  ${ctx.socio && hasRedeemed(db, ctx.socio.id, o.id) ? html`<p class="etiqueta etiqueta-ok">Ya la has usado</p>` : ''}</li>`)}</ul>`
  : html`<section class="vacio"><p>No hay ofertas vigentes ahora mismo. Vuelve pronto.</p></section>`}` });
  });

  router.get('/ofertas/:id', (ctx) => {
    const o = getOffer(db, ctx.params.id);
    if (!o || !o.activa) return ctx.notFound();
    const vigente = o.desde <= today() && o.hasta >= today();
    ctx.page({ title: o.titulo, active: '/ofertas', main: html`
<p><a href="/ofertas">‹ Todas las ofertas</a></p>
<article class="detalle"><h1>${o.titulo}</h1>
<p class="entradilla">${o.descripcion}</p>
<dl class="datos"><dt>Puesto</dt><dd>${o.puesto}, ${o.mercado}</dd><dt>Vigencia</dt><dd>Del ${fechaLarga(o.desde)} al ${fechaLarga(o.hasta)}${vigente ? '' : ' (fuera de vigencia)'}</dd><dt>Condiciones</dt><dd>${o.condiciones}</dd></dl>
<h2>Cómo usarla</h2>
<ol class="pasos-simples"><li>Ve al puesto y enseña tu carnet (en el móvil o impreso).</li><li>El comerciante comprueba tu número de socio.</li><li>Lo registra y te aplica la ventaja.</li></ol>
${ctx.socio ? (hasRedeemed(db, ctx.socio.id, o.id) ? html`<p class="etiqueta etiqueta-ok">Ya has usado esta oferta</p>` : html`<p><a class="boton" href="/carnet">Abrir mi carnet</a></p>`)
 : html`<p><a class="boton" href="/registro">Crear mi carnet para usarla</a></p>`}</article>` });
  });

  router.get('/actividades', (ctx) => {
    const items = listUpcoming(db);
    ctx.page({ title: 'Actividades', active: '/actividades', main: html`
<h1>Actividades de sostenibilidad social</h1>
<p class="entradilla">Charlas, talleres y encuentros para cuidar el comercio de cercanía y a las personas que lo hacen posible.</p>
${items.length ? html`<ul class="agenda">${items.map((a) => html`<li class="agenda-item">
  <div class="agenda-fecha"><span>${fechaLarga(a.fecha)}</span>${hora(a.fecha) ? html`<span>${hora(a.fecha)} h</span>` : ''}</div>
  <div><h2>${a.titulo}</h2><p>${a.descripcion}</p><p class="meta">${a.lugar}<br>Cómo participar: ${a.como_participar}</p></div></li>`)}</ul>`
  : html`<section class="vacio"><p>No hay actividades programadas. Suscríbete al <a href="/boletin">boletín</a> y te avisamos.</p></section>`}` });
  });

  router.get('/logros', (ctx) => {
    const ind = listPublished(db);
    const comunidad = [['Personas socias', countMembers(db), 'Sistema de registro'], ['Suscripciones al boletín', countSubscribers(db), 'Sistema de registro'],
      ['Puestos con oferta vigente', countParticipatingStalls(db), 'Panel de gestión'], ['Canjes registrados a mano', countRedemptions(db), 'Puestos adheridos']];
    ctx.page({ title: 'Logros colectivos', active: '/logros', main: html`
<h1>Logros de la comunidad</h1>
<p class="entradilla">Lo que sabemos y de dónde sale. Distinguimos lo observado de lo estimado y no atribuimos a ninguna compra ahorros que no se hayan medido.</p>
<h2>Comunidad (datos del prototipo)</h2>
<ul class="cifras">${comunidad.map(([n, v, f]) => html`<li><span class="cifra">${v}</span><span>${n}</span><span class="meta">Fuente: ${f}</span></li>`)}</ul>
<h2>Indicadores publicados</h2>
${ind.length ? html`<div class="tabla-envoltura"><table><caption class="solo-lectores">Indicadores con fuente y periodo</caption>
<thead><tr><th scope="col">Indicador</th><th scope="col">Valor</th><th scope="col">Tipo</th><th scope="col">Fuente</th><th scope="col">Periodo</th></tr></thead>
<tbody>${ind.map((i) => html`<tr><th scope="row">${i.nombre}</th><td>${i.valor}</td><td><span class="etiqueta ${i.tipo === 'observado' ? 'etiqueta-ok' : 'etiqueta-aviso'}">${i.tipo}</span></td><td>${i.fuente}</td><td>${i.periodo}</td></tr>`)}</tbody></table></div>`
  : html`<p>Todavía no hay indicadores publicados.</p>`}
<p class="nota">Los indicadores ambientales o económicos solo se publicarán cuando Comiruña facilite datos y se acuerde una metodología verificable.</p>
<section id="boletin" aria-labelledby="b"><h2 id="b">Recibe estos resultados en tu correo</h2>${boletinForm()}</section>` });
  });

  router.get('/boletin', (ctx) => ctx.page({ title: 'Boletín', main: html`<h1>Boletín de la comunidad</h1>
<p class="entradilla">Noticias, actividades y resultados colectivos con su fuente y su periodo. La suscripción es voluntaria y no hace falta tener carnet.</p>${boletinForm()}` }));

  router.post('/boletin', (ctx) => {
    if (!allow(`bol:${ctx.ip}`, 10, 60_000)) return ctx.page({ title: 'Demasiados intentos', main: html`<section class="vacio"><h1>Demasiados intentos</h1><p>Espera un minuto y vuelve a probar.</p></section>` }, 429);
    const r = subscribe(db, ctx.form.email);
    if (!r.ok) return ctx.page({ title: 'Boletín', main: html`<h1>Boletín de la comunidad</h1>${boletinForm({ error: r.error, email: ctx.form.email })}` }, 400);
    ctx.page({ title: 'Suscripción registrada', main: html`<section class="vacio"><h1>Suscripción registrada</h1><p>Recibirás el boletín cuando se publique. Podrás darte de baja desde cualquier envío.</p><p><a class="boton" href="/">Volver al inicio</a></p></section>` });
  });

  router.get('/boletin/baja/:token', (ctx) => {
    const row = findByUnsubToken(db, ctx.params.token);
    if (!row) return ctx.notFound();
    ctx.page({ title: 'Darme de baja', main: html`<section class="vacio"><h1>Darte de baja del boletín</h1>
<p>${row.baja_fecha ? 'Ya estás dado de baja.' : 'Dejarás de recibir el boletín. Tu carnet, si lo tienes, no cambia.'}</p>
${row.baja_fecha ? '' : html`<form method="post" action="/boletin/baja/${ctx.params.token}"><button class="boton" type="submit">Confirmar la baja</button></form>`}</section>` });
  });
  router.post('/boletin/baja/:token', (ctx) => {
    if (!unsubscribe(db, ctx.params.token).ok) return ctx.notFound();
    ctx.page({ title: 'Baja confirmada', main: html`<section class="vacio"><h1>Baja confirmada</h1><p>No volverás a recibir el boletín. Si cambias de idea, puedes suscribirte de nuevo.</p><p><a class="boton" href="/">Volver al inicio</a></p></section>` });
  });

  router.get('/privacidad', (ctx) => ctx.page({ title: 'Privacidad', main: html`
<h1>Privacidad</h1>
<p class="entradilla">Este es un texto de trabajo para el prototipo. Antes del piloto real debe revisarlo Comiruña (responsable del tratamiento y delegado de protección de datos).</p>
<h2>Qué datos pedimos</h2><p>Para crear tu carnet: nombre o alias y correo electrónico. Nada más. En el prototipo no uses datos reales.</p>
<h2>Para qué</h2><p>Identificarte como socia o socio y que el comerciante pueda validar las ofertas. No vendemos ni cedemos tus datos.</p>
<h2>Boletín</h2><p>Es independiente del carnet. Solo recibes el boletín si marcas la casilla o te suscribes en su formulario, y puedes darte de baja con un clic.</p>
<h2>Tus derechos</h2><p>Puedes pedir acceso, rectificación o supresión de tus datos a Comiruña (contacto por definir antes del piloto).</p>
<h2>Si no usas móvil</h2><p>Pide en un puesto adherido que te den de alta y te impriman el carnet.</p>` }));
}
