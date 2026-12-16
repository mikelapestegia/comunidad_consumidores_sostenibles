# Pasaporte sostenible de los mercados (MVP)

Carnet digital de la comunidad de consumidores sostenibles de los mercados municipales de Navarra.
**Prototipo con datos ficticios.** Diseño: `docs/superpowers/specs/`. Plan: `docs/superpowers/plans/`.

## Arrancar
```bash
npm install
npm start          # http://localhost:3000 (modo demostración, carga datos ficticios)
npm test           # 13 pruebas
```
Requiere Node 22.5 o superior (usa `node:sqlite`, aún experimental: todo el acceso está en `src/db.js`).

Demostración: gestión en `/admin` (contraseña `demo-admin`); puestos en `/puesto` (código `puesto-N`, con N = 1, 2, 3, 4).

## Qué funciona y qué se simula
| Real | Simulado |
|---|---|
| Alta, carnet con QR, ofertas, canje manual en el puesto (una vez por socio y oferta), agenda, suscripción y baja del boletín, alta asistida con carnet imprimible, panel | Envío de correos (bandeja en `/admin/correos`, envío del boletín guardado sin enviar) y todos los datos |

No incluye (fases 3 y 4): puntos, pagos, Wallet, notificaciones, inscripción a actividades. La tabla `eventos` registra altas, canjes y bajas para construir puntos y sellos sin rehacer nada.

## Estructura
- `src/modules/`: dominio sin HTTP (socios, ofertas, actividades, indicadores, boletín, eventos).
- `src/routes/`: páginas públicas, socio, puesto y gestión. `src/html.js`: plantillas con escape automático.
- `public/`: CSS, manifest PWA, service worker (solo cachea recursos estáticos, nunca páginas con datos).

## App móvil (PWA)
La web es una Progressive Web App: se instala como app en el móvil sin tiendas de aplicaciones.
- **Android/Chrome y escritorio:** botón «Instalar app» (aparece en la cabecera cuando el navegador lo permite) o menú ⋮ ▸ *Instalar aplicación*.
- **iOS/Safari:** Compartir ▸ *Añadir a pantalla de inicio* (la app muestra una guía la primera vez).
- Al abrirse arranca directamente en `/carnet`, a pantalla completa (`standalone`), con accesos directos al carnet, ofertas y actividades desde el icono.
- Iconos generados en `public/` (`pwa-192.png`, `pwa-512.png`, `maskable-512.png`, `apple-touch-icon.png`); el service worker los cachea junto a CSS/JS. Los datos personales nunca se cachean: la app necesita conexión salvo la parte visual.

## Producción (piloto real)
Variables obligatorias: `NODE_ENV=production`, `SECRET` (cadena larga aleatoria), `ADMIN_PASSWORD`; además `BASE_URL`, `PORT`, `DB_PATH`. Servir siempre tras HTTPS (las cookies pasan a `Secure`).

**Pendiente antes del piloto real**
1. Verificar el correo en el alta (hoy el carnet nuevo se abre al instante) y enviar correo real.
2. Revisión jurídica del texto de `/privacidad` por Comiruña.
3. Sustituir contraseñas compartidas de puesto/gestión por cuentas individuales.
4. Definir mercado, puestos, responsables y atención a incidencias.

## Copias de seguridad y recuperación
La base es un solo archivo (`DB_PATH`, por defecto `data/pasaporte.db`, con modo WAL).
```bash
sqlite3 data/pasaporte.db ".backup 'copia-$(date +%F).db'"   # copia consistente en caliente
```
Programa esa copia cada día y guárdala fuera del servidor. Para recuperar: parar la app, sustituir el archivo por la copia y arrancar.

## Procedimiento de gestión
Una persona autorizada entra en `/admin` y, desde las pestañas, publica ofertas, actividades e indicadores (obligatorios fuente, periodo y tipo observado/estimado) y prepara el boletín. No se publican cifras de impacto ambiental sin método validado.
