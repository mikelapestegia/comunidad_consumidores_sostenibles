import { html, field } from '../html.js';
import { carnetView } from '../carnet.js';
import { registerMember, getMemberByToken, requestAccessLink } from '../modules/members.js';
import { BOLETIN_TEXTO } from './public.js';

const TTL = 60 * 60 * 24 * 30;

export function registerMember_form(v = {}, errors = {}) {
  return html`<form method="post" action="/registro" class="formulario" novalidate>
  ${field({ name: 'nombre', label: 'Nombre o alias', value: v.nombre || '', error: errors.nombre, attrs: 'autocomplete="given-name" maxlength="60"' })}
  ${field({ name: 'email', label: 'Correo electrónico', type: 'email', value: v.email || '', error: errors.email, hint: 'Lo usaremos solo para tu carnet.', attrs: 'autocomplete="email" inputmode="email"' })}
  <div class="campo ${errors.acepta ? 'campo-error' : ''}"><label class="casilla"><input type="checkbox" name="acepta" value="1" required ${errors.acepta ? 'aria-invalid="true" aria-describedby="acepta-err"' : ''}>
    <span>He leído la <a href="/privacidad">información de privacidad</a> y acepto que se guarden mis datos para gestionar mi carnet.</span></label>
    ${errors.acepta ? html`<p class="error" id="acepta-err">${errors.acepta}</p>` : ''}</div>
  <div class="campo separado"><label class="casilla"><input type="checkbox" name="boletin" value="1"><span>${BOLETIN_TEXTO} <em>(opcional, puedes darte de baja cuando quieras)</em></span></label></div>
  <button class="boton" type="submit">Crear mi carnet</button></form>`;
}

export function registerMemberRoutes({ router, db, config, allow }) {
  router.get('/registro', (ctx) => {
    if (ctx.socio) return ctx.redirect('/carnet');
    ctx.page({ title: 'Crear mi carnet', main: html`<h1>Crea tu carnet</h1><p class="entradilla">Dos datos y estás dentro. Sin contraseñas ni aplicaciones.</p>${registerMember_form()}` });
  });

  router.post('/registro', (ctx) => {
    if (!allow(`reg:${ctx.ip}`, 10, 10 * 60_000)) return ctx.page({ title: 'Demasiados intentos', main: html`<section class="vacio"><h1>Demasiados intentos</h1><p>Espera unos minutos y vuelve a probar.</p></section>` }, 429);
    const r = registerMember(db, ctx.form);
    if (!r.ok) return ctx.page({ title: 'Crear mi carnet', main: html`<h1>Crea tu carnet</h1><p class="error resumen" role="alert">Revisa los campos marcados.</p>${registerMember_form(ctx.form, r.errors)}` }, 400);
    if (r.duplicate) {
      requestAccessLink(db, ctx.form.email, config.baseUrl);
      return ctx.page({ title: 'Revisa tu correo', main: html`<section class="vacio"><h1>Revisa tu correo</h1><p>Si ese correo ya tenía carnet, te hemos enviado un enlace para abrirlo.</p><p class="nota">En el prototipo el correo se guarda en una bandeja de demostración del panel de gestión.</p></section>` });
    }
    ctx.setSession('s_socio', `socio:${r.member.id}`, TTL);
    ctx.redirect('/carnet?nuevo=1');
  });

  router.get('/acceso', (ctx) => ctx.page({ title: 'Acceder a mi carnet', main: html`<h1>Accede a tu carnet</h1>
<p class="entradilla">Te enviamos un enlace al correo con el que te registraste. No necesitas contraseña.</p>
<form method="post" action="/acceso" class="formulario" novalidate>${field({ name: 'email', label: 'Correo electrónico', type: 'email', attrs: 'autocomplete="email" inputmode="email"' })}
<button class="boton" type="submit">Enviarme el enlace</button></form><p>¿Aún no tienes carnet? <a href="/registro">Créalo ahora</a>.</p>` }));

  router.post('/acceso', (ctx) => {
    if (allow(`acc:${ctx.ip}`, 5, 10 * 60_000)) requestAccessLink(db, ctx.form.email, config.baseUrl);
    ctx.page({ title: 'Revisa tu correo', main: html`<section class="vacio"><h1>Revisa tu correo</h1><p>Si hay un carnet con ese correo, te hemos enviado un enlace de acceso.</p><p class="nota">En el prototipo el correo se guarda en una bandeja de demostración del panel de gestión.</p></section>` });
  });

  router.get('/acceso/:token', (ctx) => {
    const m = getMemberByToken(db, ctx.params.token);
    if (!m) return ctx.page({ title: 'Enlace no válido', main: html`<section class="vacio"><h1>Este enlace no es válido</h1><p>Pide uno nuevo con tu correo.</p><p><a class="boton" href="/acceso">Pedir un enlace</a></p></section>` }, 404);
    ctx.setSession('s_socio', `socio:${m.id}`, TTL);
    ctx.redirect('/carnet');
  });

  router.get('/carnet', async (ctx) => {
    if (!ctx.socio) return ctx.redirect('/acceso');
    const card = await carnetView(ctx.socio, config.baseUrl);
    ctx.page({ title: 'Mi carnet', active: '/carnet', main: html`
${ctx.url.searchParams.get('nuevo') ? html`<p class="resumen ok" role="status">¡Listo! Tu carnet está creado. Guárdalo en la pantalla de inicio de tu móvil para tenerlo a mano.</p>` : ''}
<div class="carnet-zona">${card}
<div class="carnet-acciones"><h1 class="h2">Tu carnet</h1>
<p>Enséñalo en cualquier puesto adherido. Si no tienes el móvil a mano, di tu número de socio.</p>
<p><a class="boton" href="/ofertas">Ver ofertas</a> <button class="boton boton-claro" type="button" data-print>Imprimir carnet</button></p>
<form method="post" action="/salir"><button class="enlace" type="submit">Cerrar sesión en este dispositivo</button></form></div></div>` });
  });

  router.post('/salir', (ctx) => { ctx.clearSession('s_socio'); ctx.redirect('/'); });
}
