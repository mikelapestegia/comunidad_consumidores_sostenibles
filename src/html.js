// Plantillas con escape automático: cualquier valor interpolado se escapa salvo que sea raw()/html``.
const RAW = Symbol('raw');
export const raw = (s) => ({ [RAW]: true, s: String(s) });
export function esc(v) {
  return String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}
const render = (v) => (v == null || v === false ? '' : Array.isArray(v) ? v.map(render).join('') : v[RAW] ? v.s : esc(v));
export function html(strings, ...vals) {
  let out = strings[0];
  vals.forEach((v, i) => { out += render(v) + strings[i + 1]; });
  return raw(out);
}
export const toText = (h) => render(h);

const fmt = new Intl.DateTimeFormat('es-ES', { timeZone: 'Europe/Madrid', day: 'numeric', month: 'long', year: 'numeric' });
const fmtHora = new Intl.DateTimeFormat('es-ES', { timeZone: 'Europe/Madrid', hour: '2-digit', minute: '2-digit' });
export function fechaLarga(iso) {
  const d = new Date(iso.length === 10 ? iso + 'T12:00:00' : iso);
  return Number.isNaN(d.getTime()) ? iso : fmt.format(d);
}
export function hora(iso) {
  return iso.length > 10 ? fmtHora.format(new Date(iso)) : '';
}

/** Sello circular con texto en arco: motivo del pasaporte. */
export function stamp(size = 120) {
  return raw(`<svg class="sello" width="${size}" height="${size}" viewBox="0 0 120 120" role="img" aria-label="Sello del pasaporte sostenible">
  <defs><path id="arco" d="M60,60 m-44,0 a44,44 0 1,1 88,0 a44,44 0 1,1 -88,0"/></defs>
  <circle cx="60" cy="60" r="56" fill="none" stroke="currentColor" stroke-width="2.5"/>
  <circle cx="60" cy="60" r="34" fill="none" stroke="currentColor" stroke-width="1.5" stroke-dasharray="2 4"/>
  <text font-size="10.5" font-weight="700" letter-spacing="2.2" fill="currentColor"><textPath href="#arco" startOffset="0">MERCADOS MUNICIPALES · NAVARRA · </textPath></text>
  <path d="M60 44c-9 6-12 14-9 22 3 7 10 10 9 10s6-3 9-10c3-8 0-16-9-22z" fill="currentColor"/>
  <path d="M60 76V58" stroke="#fff" stroke-width="2" stroke-linecap="round"/></svg>`);
}

const NAV = [['/', 'Inicio'], ['/ofertas', 'Ofertas'], ['/actividades', 'Actividades'], ['/logros', 'Logros']];

export function layout({ title, main, active = '', socio = null, bare = false, description = '' }) {
  const t = title ? `${title} · Pasaporte sostenible` : 'Pasaporte sostenible de los mercados';
  return '<!doctype html>' + toText(html`<html lang="es"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${t}</title><meta name="description" content="${description || 'Carnet digital de la comunidad de consumidores sostenibles de los mercados municipales de Navarra.'}">
<meta name="theme-color" content="#14302B"><link rel="manifest" href="/manifest.webmanifest"><link rel="icon" href="/icon.svg" type="image/svg+xml">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="apple-mobile-web-app-title" content="Pasaporte"><link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="stylesheet" href="/styles.css"></head><body>
<a class="saltar" href="#contenido">Saltar al contenido</a>
<div class="aviso-prototipo" role="note"><strong>Prototipo:</strong> datos ficticios. El envío de correos y los canjes son simulaciones de demostración.</div>
${bare ? '' : html`<header class="cabecera"><div class="ancho cabecera-fila">
  <a class="marca" href="/"><span class="marca-sello" aria-hidden="true">${stamp(34)}</span><span>Pasaporte sostenible</span></a>
  <nav aria-label="Principal"><ul class="menu">${NAV.map(([h, l]) => html`<li><a href="${h}" ${active === h ? raw('aria-current="page"') : ''}>${l}</a></li>`)}
  <li><a class="menu-carnet" href="/carnet" ${active === '/carnet' ? raw('aria-current="page"') : ''}>${socio ? 'Mi carnet' : 'Entrar'}</a></li></ul></nav>
</div><div class="toldo" aria-hidden="true"></div></header>`}
<main id="contenido" class="ancho">${main}</main>
<footer class="pie"><div class="ancho"><p>Iniciativa piloto de la comunidad de consumidores sostenibles de los mercados municipales de Navarra.</p>
<ul class="pie-enlaces"><li><a href="/privacidad">Privacidad</a></li><li><a href="/boletin">Boletín</a></li><li><a href="/puesto">Acceso puestos</a></li><li><a href="/admin">Gestión</a></li></ul></div></footer>
<script src="/app.js" defer></script></body></html>`);
}

/** Campo de formulario accesible con etiqueta, ayuda y error asociados. */
export function field({ name, label, type = 'text', value = '', error, hint, required = true, attrs = '' }) {
  const hid = hint ? `${name}-hint` : '', eid = error ? `${name}-err` : '';
  const describedby = [hid, eid].filter(Boolean).join(' ');
  return html`<div class="campo ${error ? 'campo-error' : ''}"><label for="${name}">${label}</label>
  ${hint ? html`<p class="ayuda" id="${hid}">${hint}</p>` : ''}
  <input id="${name}" name="${name}" type="${type}" value="${value}" ${required ? raw('required') : ''} ${describedby ? raw(`aria-describedby="${describedby}"`) : ''} ${error ? raw('aria-invalid="true"') : ''} ${raw(attrs)}>
  ${error ? html`<p class="error" id="${eid}">${error}</p>` : ''}</div>`;
}
export function area({ name, label, value = '', rows = 3, hint }) {
  return html`<div class="campo"><label for="${name}">${label}</label>${hint ? html`<p class="ayuda">${hint}</p>` : ''}
  <textarea id="${name}" name="${name}" rows="${rows}" required>${value}</textarea></div>`;
}
