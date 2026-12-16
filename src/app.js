import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { layout, html, toText } from './html.js';
import { makeRouter } from './router.js';
import { makeSigner, makeRateLimiter, SECURITY_HEADERS } from './security.js';
import { getMember } from './modules/members.js';
import { registerPublic } from './routes/public.js';
import { registerMemberRoutes } from './routes/member.js';
import { registerShop } from './routes/shop.js';
import { registerAdmin } from './routes/admin.js';

const PUBLIC_DIR = join(fileURLToPath(new URL('.', import.meta.url)), '..', 'public');
const MIME = { '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml',
  '.webmanifest': 'application/manifest+json', '.png': 'image/png' };
const MAX_BODY = 20_000;

function parseCookies(header = '') {
  return Object.fromEntries(header.split(';').map((c) => c.trim().split(/=(.*)/s).slice(0, 2)).filter(([k]) => k));
}
async function readForm(req) {
  if (req.method !== 'POST') return {};
  let size = 0; const chunks = [];
  for await (const c of req) { size += c.length; if (size > MAX_BODY) throw Object.assign(new Error('grande'), { status: 413 }); chunks.push(c); }
  return Object.fromEntries(new URLSearchParams(Buffer.concat(chunks).toString()));
}

export function createApp({ db, config }) {
  const router = makeRouter();
  const signer = makeSigner(config.secret);
  const allow = makeRateLimiter();
  const deps = { db, config, signer, allow, router };
  registerPublic(deps); registerMemberRoutes(deps); registerShop(deps); registerAdmin(deps);

  return async function handle(req, res) {
    const url = new URL(req.url, 'http://x');
    const cookies = parseCookies(req.headers.cookie);
    const setCookies = [];
    const send = (status, type, body, extra = {}) => {
      res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store', ...SECURITY_HEADERS, ...(setCookies.length ? { 'Set-Cookie': setCookies } : {}), ...extra });
      res.end(body);
    };
    try {
      // Archivos estáticos
      if (req.method === 'GET' && !router.hasPath(url.pathname) && extname(url.pathname)) {
        const file = normalize(join(PUBLIC_DIR, url.pathname));
        if (file.startsWith(PUBLIC_DIR) && MIME[extname(file)]) {
          try {
            const body = await readFile(file);
            res.writeHead(200, { 'Content-Type': MIME[extname(file)], 'Cache-Control': 'public, max-age=300', ...SECURITY_HEADERS });
            return res.end(body);
          } catch { /* cae al 404 */ }
        }
      }
      // Protección CSRF: un POST con Origin debe ser del mismo sitio.
      if (req.method === 'POST' && req.headers.origin && new URL(req.headers.origin).host !== req.headers.host) {
        return send(403, 'text/plain; charset=utf-8', 'Solicitud no permitida');
      }
      const m = router.match(req.method === 'HEAD' ? 'GET' : req.method, url.pathname);
      const secureFlag = config.production ? '; Secure' : '';
      const sessionOf = (name) => signer.verify(cookies[name]);
      const socioId = Number((sessionOf('s_socio') || '').replace('socio:', '')) || null;
      const ctx = {
        req, res, db, config, url, params: m?.params ?? {}, cookies, signer, allow,
        ip: req.socket.remoteAddress || 'x',
        form: await readForm(req),
        socio: socioId ? getMember(db, socioId) : null,
        puestoId: Number((sessionOf('s_puesto') || '').replace('puesto:', '')) || null,
        isAdmin: sessionOf('s_admin') === 'admin',
        setSession(name, value, ttl) {
          setCookies.push(`${name}=${signer.sign(value, ttl)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${ttl}${secureFlag}`);
        },
        clearSession(name) { setCookies.push(`${name}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secureFlag}`); },
        page(opts, status = 200) { return send(status, 'text/html; charset=utf-8', layout({ socio: ctx.socio, ...opts })); },
        redirect(to) { return send(303, 'text/plain', '', { Location: to }); },
        send,
        notFound() {
          return ctx.page({ title: 'No encontrado', main: html`<section class="vacio"><h1>No encontramos esa página</h1><p>Puede que el enlace haya cambiado o ya no exista.</p><p><a class="boton" href="/">Volver al inicio</a></p></section>` }, 404);
        },
      };
      if (!m) return ctx.notFound();
      return await m.handler(ctx);
    } catch (err) {
      const status = err.status || 500;
      if (status === 500) console.error(err);
      const msg = status === 413 ? 'El formulario es demasiado grande.' : 'Ha ocurrido un error. Inténtalo de nuevo en unos minutos.';
      if (res.headersSent) return res.end();
      return send(status, 'text/html; charset=utf-8', layout({ title: 'Error', main: html`<section class="vacio"><h1>Algo no ha ido bien</h1><p>${msg}</p><p><a class="boton" href="/">Volver al inicio</a></p></section>` }));
    }
  };
}
