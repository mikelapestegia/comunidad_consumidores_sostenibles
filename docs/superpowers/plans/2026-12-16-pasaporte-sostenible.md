# Pasaporte Sostenible Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox syntax.

**Goal:** MVP web del pasaporte sostenible de los mercados municipales (alta por QR, carnet, ofertas, agenda, boletín, panel).

**Architecture:** Node 22 con servidor HTTP propio, HTML en servidor, SQLite (`node:sqlite`) tras `src/db.js`. Módulos de dominio independientes en `src/modules/` (sin HTTP) y rutas finas en `src/routes/`. Tabla `eventos` como registro de acciones para futuros puntos.

**Tech Stack:** Node 22, `node:sqlite`, `node:test`, `qrcode`.

**Spec:** `docs/superpowers/specs/2026-12-16-pasaporte-sostenible-design.md`

## Global Constraints
- Castellano; aviso visible "PROTOTIPO: datos ficticios".
- Boletín: casilla desmarcada, separada, con fecha de consentimiento y baja por token.
- Sin puntos/pagos/Wallet. Indicadores con fuente, periodo y tipo observado/estimado.
- Consultas parametrizadas; todo HTML escapado; cookies HttpOnly+SameSite=Lax firmadas con HMAC.
- WCAG 2.2 AA: contraste, objetivos ≥44px, foco visible.

## Review Focus
- Correo duplicado en alta (mayúsculas distintas) → no duplica, mensaje neutro.
- Canje repetido de una oferta por el mismo socio → rechazado (un canje por socio y oferta).
- Oferta caducada o inactiva → no canjeable.
- XSS en nombre/alias → escapado.
- Baja con token inválido → 404, sin filtrar existencia.

## Tasks
### Task 1: Base (db, config, seguridad, html)
Files: `src/db.js`, `src/config.js`, `src/security.js`, `src/html.js`, `tests/security.test.js`.
Interfaces produce: `openDb(path): DatabaseSync` con esquema; `sign(value)/verify(signed)`; `esc(str)`; `rateLimit(key, max, windowMs): boolean`.
- [ ] Test de firma/verificación, escape y rate limit → falla → implementar → pasa → commit.

### Task 2: Dominio (miembros, ofertas, actividades, indicadores, boletín)
Files: `src/modules/*.js`, `tests/modules.test.js`.
Produce: `registerMember(db,{nombre,email,acepta,boletin})`, `redeemOffer(db,{memberId,offerId,puestoId})`, `listOffers`, `listActivities`, `listIndicators`, `subscribe/unsubscribe`, `logEvent`.
- [ ] Tests de Review Focus (duplicados, canje repetido, caducada) → implementar → commit.

### Task 3: Rutas y vistas
Files: `src/server.js`, `src/routes/{public,member,shop,admin}.js`, `public/*`, `src/seed.js`, `tests/http.test.js`.
- [ ] Tests HTTP end-to-end (alta→carnet→canje→baja, auth panel, XSS) → implementar → commit.

### Task 4: Diseño, PWA, docs y verificación en navegador
Files: `public/styles.css`, `manifest.webmanifest`, `sw.js`, `README.md`.
- [ ] Capturas con Playwright en móvil; revisar accesibilidad; README con procedimiento de gestión y copias de seguridad.
