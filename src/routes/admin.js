import { html, field, area, fechaLarga } from '../html.js';
import { safeEqual } from '../security.js';
import { listAllOffers, listPuestos, createOffer, setOfferActive, countRedemptions, countParticipatingStalls } from '../modules/offers.js';
import { listAllActivities, createActivity, setActivityActive } from '../modules/activities.js';
import { listAllIndicators, listPublished, createIndicator, setIndicatorPublished } from '../modules/indicators.js';
import { countSubscribers, simulateSend } from '../modules/newsletter.js';
import { countMembers } from '../modules/members.js';

const TABS = [['/admin', 'Resumen'], ['/admin/ofertas', 'Ofertas'], ['/admin/actividades', 'Actividades'], ['/admin/indicadores', 'Indicadores'], ['/admin/boletin', 'Boletín'], ['/admin/correos', 'Correos simulados']];

export function registerAdmin({ router, db, config, allow }) {
  const shell = (ctx, active, title, body, status = 200) => ctx.page({ title: `Gestión · ${title}`, main: html`
<div class="admin-cab"><h1>Gestión</h1><form method="post" action="/admin/salir"><button class="enlace" type="submit">Cerrar sesión</button></form></div>
<nav aria-label="Gestión"><ul class="pestanas">${TABS.map(([h, l]) => html`<li><a href="${h}" ${h === active ? html`aria-current="page"` : ''}>${l}</a></li>`)}</ul></nav>${body}` }, status);
  const guard = (fn) => (ctx) => (ctx.isAdmin ? fn(ctx) : ctx.redirect('/admin'));
  const msg = (ctx) => { const e = ctx.url.searchParams.get('e'), o = ctx.url.searchParams.get('ok');
    return e ? html`<p class="resumen error" role="alert">${e}</p>` : o ? html`<p class="resumen ok" role="status">${o}</p>` : ''; };
  const back = (ctx, path, r, okText) => ctx.redirect(`${path}?${r.ok ? 'ok=' + encodeURIComponent(okText) : 'e=' + encodeURIComponent(r.error)}`);
  const toggleBtn = (action, id, on) => html`<form method="post" action="${action}/${id}/${on ? 'ocultar' : 'activar'}"><button class="enlace" type="submit">${on ? 'Desactivar' : 'Activar'}</button></form>`;

  router.get('/admin', (ctx) => {
    if (!ctx.isAdmin) return ctx.page({ title: 'Gestión', main: html`<h1>Gestión</h1><p class="entradilla">Acceso restringido a la persona autorizada de Comiruña.</p>
<form method="post" action="/admin" class="formulario">${field({ name: 'password', label: 'Contraseña', type: 'password', attrs: 'autocomplete="current-password"' })}
${config.demo ? html`<p class="nota">Demostración: la contraseña es <code>demo-admin</code>.</p>` : ''}<button class="boton" type="submit">Entrar</button></form>` });
    shell(ctx, '/admin', 'Resumen', html`<h2>Seguimiento del piloto</h2><ul class="cifras">
<li><span class="cifra">${countMembers(db)}</span><span>Socios</span></li><li><span class="cifra">${countSubscribers(db)}</span><span>Suscritos al boletín</span></li>
<li><span class="cifra">${countParticipatingStalls(db)}</span><span>Puestos con oferta vigente</span></li><li><span class="cifra">${countRedemptions(db)}</span><span>Canjes registrados</span></li></ul>
<p class="nota">Procedimiento: actualiza ofertas, actividades e indicadores desde las pestañas. Cada indicador exige fuente y periodo. Copias de seguridad: consulta el README.</p>`);
  });
  router.post('/admin', (ctx) => {
    if (!allow(`adm:${ctx.ip}`, 5, 10 * 60_000) || !safeEqual(ctx.form.password ?? '', config.adminPassword))
      return ctx.page({ title: 'Gestión', main: html`<section class="vacio"><h1>No hemos podido entrar</h1><p>Contraseña incorrecta o demasiados intentos. Espera unos minutos.</p><p><a class="boton" href="/admin">Volver</a></p></section>` }, 401);
    ctx.setSession('s_admin', 'admin', 60 * 60 * 4); ctx.redirect('/admin');
  });
  router.post('/admin/salir', (ctx) => { ctx.clearSession('s_admin'); ctx.redirect('/admin'); });

  router.get('/admin/ofertas', guard((ctx) => shell(ctx, '/admin/ofertas', 'Ofertas', html`${msg(ctx)}
<h2>Nueva oferta</h2><form method="post" action="/admin/ofertas" class="formulario">
<div class="campo"><label for="puesto_id">Puesto</label><select id="puesto_id" name="puesto_id" required>${listPuestos(db).map((p) => html`<option value="${p.id}">${p.nombre} · ${p.mercado}</option>`)}</select></div>
${field({ name: 'titulo', label: 'Título', attrs: 'maxlength="100"' })}${area({ name: 'descripcion', label: 'Descripción' })}${area({ name: 'condiciones', label: 'Condiciones', hint: 'Qué incluye, límites y cómo se valida.' })}
${field({ name: 'desde', label: 'Válida desde', type: 'date' })}${field({ name: 'hasta', label: 'Válida hasta', type: 'date' })}<button class="boton" type="submit">Publicar oferta</button></form>
<h2>Ofertas existentes</h2><ul class="lista">${listAllOffers(db).map((o) => html`<li><strong>${o.titulo}</strong><span class="meta">${o.puesto} · ${o.desde} a ${o.hasta} · ${o.activa ? 'activa' : 'inactiva'}</span>${toggleBtn('/admin/ofertas', o.id, o.activa)}</li>`)}</ul>`)));
  router.post('/admin/ofertas', guard((ctx) => back(ctx, '/admin/ofertas', createOffer(db, ctx.form), 'Oferta publicada.')));
  router.post('/admin/ofertas/:id/:accion', guard((ctx) => { setOfferActive(db, ctx.params.id, ctx.params.accion === 'activar'); ctx.redirect('/admin/ofertas'); }));

  router.get('/admin/actividades', guard((ctx) => shell(ctx, '/admin/actividades', 'Actividades', html`${msg(ctx)}
<h2>Nueva actividad</h2><form method="post" action="/admin/actividades" class="formulario">${field({ name: 'titulo', label: 'Título', attrs: 'maxlength="100"' })}${area({ name: 'descripcion', label: 'Descripción' })}
${field({ name: 'lugar', label: 'Lugar' })}${field({ name: 'fecha', label: 'Fecha y hora', type: 'datetime-local' })}${field({ name: 'como_participar', label: 'Cómo participar', hint: 'Ejemplo: entrada libre hasta completar aforo.' })}<button class="boton" type="submit">Publicar actividad</button></form>
<h2>Actividades existentes</h2><ul class="lista">${listAllActivities(db).map((a) => html`<li><strong>${a.titulo}</strong><span class="meta">${fechaLarga(a.fecha)} · ${a.lugar} · ${a.activa ? 'visible' : 'oculta'}</span>${toggleBtn('/admin/actividades', a.id, a.activa)}</li>`)}</ul>`)));
  router.post('/admin/actividades', guard((ctx) => back(ctx, '/admin/actividades', createActivity(db, ctx.form), 'Actividad publicada.')));
  router.post('/admin/actividades/:id/:accion', guard((ctx) => { setActivityActive(db, ctx.params.id, ctx.params.accion === 'activar'); ctx.redirect('/admin/actividades'); }));

  router.get('/admin/indicadores', guard((ctx) => shell(ctx, '/admin/indicadores', 'Indicadores', html`${msg(ctx)}
<p class="nota">No publiques ahorros de CO₂, residuos o impacto económico sin datos y metodología validados con Comiruña. Si es una estimación, márcala como tal.</p>
<h2>Nuevo indicador</h2><form method="post" action="/admin/indicadores" class="formulario">${field({ name: 'nombre', label: 'Indicador', attrs: 'maxlength="100"' })}${field({ name: 'valor', label: 'Valor', hint: 'Ejemplo: 128 personas' })}
${field({ name: 'fuente', label: 'Fuente' })}${field({ name: 'periodo', label: 'Periodo', hint: 'Ejemplo: noviembre de 2026' })}
<div class="campo"><label for="tipo">Tipo</label><select id="tipo" name="tipo"><option value="observado">Observado (medido)</option><option value="estimado">Estimado</option></select></div><button class="boton" type="submit">Publicar indicador</button></form>
<h2>Indicadores existentes</h2><ul class="lista">${listAllIndicators(db).map((i) => html`<li><strong>${i.nombre}: ${i.valor}</strong><span class="meta">${i.tipo} · ${i.fuente} · ${i.periodo} · ${i.publicado ? 'publicado' : 'oculto'}</span>${toggleBtn('/admin/indicadores', i.id, i.publicado)}</li>`)}</ul>`)));
  router.post('/admin/indicadores', guard((ctx) => back(ctx, '/admin/indicadores', createIndicator(db, ctx.form), 'Indicador publicado.')));
  router.post('/admin/indicadores/:id/:accion', guard((ctx) => { setIndicatorPublished(db, ctx.params.id, ctx.params.accion === 'activar'); ctx.redirect('/admin/indicadores'); }));

  router.get('/admin/boletin', guard((ctx) => {
    const ind = listPublished(db);
    const cuerpo = ind.map((i) => `- ${i.nombre}: ${i.valor} (${i.tipo}; fuente: ${i.fuente}; periodo: ${i.periodo})`).join('\n');
    const envios = db.prepare('SELECT * FROM envios_boletin ORDER BY id DESC LIMIT 10').all();
    shell(ctx, '/admin/boletin', 'Boletín', html`${msg(ctx)}<p class="nota">Envío piloto simulado: se guarda el borrador y el número de personas suscritas, pero no se manda ningún correo.</p>
<h2>Preparar envío (${countSubscribers(db)} suscritos)</h2><form method="post" action="/admin/boletin" class="formulario">${field({ name: 'asunto', label: 'Asunto', value: 'Novedades de los mercados' })}
${area({ name: 'cuerpo', label: 'Contenido', rows: 8, value: `Indicadores del periodo:\n${cuerpo || '(sin indicadores publicados)'}`, hint: 'Se rellena con los indicadores publicados, con su fuente y periodo.' })}<button class="boton" type="submit">Simular envío</button></form>
<h2>Envíos simulados</h2>${envios.length ? html`<ul class="lista">${envios.map((e) => html`<li><strong>${e.asunto}</strong><span class="meta">${fechaLarga(e.fecha)} · ${e.destinatarios} destinatarios</span></li>`)}</ul>` : html`<p>Todavía no hay envíos.</p>`}`);
  }));
  router.post('/admin/boletin', guard((ctx) => {
    const r = simulateSend(db, ctx.form);
    back(ctx, '/admin/boletin', r, `Envío simulado a ${r.destinatarios} personas.`);
  }));

  router.get('/admin/correos', guard((ctx) => {
    const rows = db.prepare('SELECT * FROM correos_simulados ORDER BY id DESC LIMIT 20').all();
    shell(ctx, '/admin/correos', 'Correos simulados', html`<p class="nota">Bandeja de demostración: aquí aparecen los enlaces de acceso que en el piloto real irían por correo.</p>
${rows.length ? html`<ul class="lista">${rows.map((r) => html`<li><strong>${r.asunto}</strong><span class="meta">Para ${r.para} · ${fechaLarga(r.fecha)}</span><a href="${new URL(r.enlace).pathname}">Abrir enlace</a></li>`)}</ul>` : html`<p>No hay correos simulados.</p>`}`);
  }));
}
