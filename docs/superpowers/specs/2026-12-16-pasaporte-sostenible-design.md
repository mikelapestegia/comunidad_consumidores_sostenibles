# Pasaporte Sostenible de los Mercados — Diseño (MVP)

Aprobado por la persona responsable el 2026-12-16 ("me encaja").

## Intención
Comiruña (sociedad municipal que gestiona los mercados de Santo Domingo, Ensanche y Ermitagaña, en Pamplona) quiere crear una comunidad de consumidores sostenibles con un pasaporte digital accesible por QR. El MVP debe demostrar el recorrido completo (alta, pasaporte, oferta, actividad, boletín) y tener una base ampliable (puntos, más mercados) sin rehacerla.

## Objetivos
- Recorrido real: QR de entrada → alta → carnet con QR individual → ver ofertas → validación manual por el comerciante → agenda → suscripción/baja del boletín.
- Panel restringido para una persona autorizada (ofertas, actividades, indicadores, envío de boletín en modo simulado).
- Arquitectura modular: cuentas, ofertas/canjes, actividades, indicadores, boletín, y un registro de eventos (`eventos`) sobre el que añadir puntos/sellos en la fase 3.

## No objetivos (fase 1)
Puntos automáticos, pagos, Wallet, notificaciones geolocalizadas, inscripción a actividades, envío real de correo (se simula y se rotula como tal).

## Anti-objetivos
Atribuir CO₂/ahorro a compras sin método; recoger datos innecesarios; mezclar consentimiento del boletín con el registro; usar datos personales reales en el prototipo.

## Decisiones (mías, corregibles)
- **Pila:** Node.js 22 sin framework de build, HTML renderizado en servidor (funciona en cualquier móvil, accesible, sin JS obligatorio), SQLite (`node:sqlite`, experimental en Node 22: acceso aislado tras `src/db.js` para poder cambiarlo), `qrcode` para QR, tests con `node:test`.
- **PWA ligera:** manifest + service worker mínimo para guardar el carnet en la pantalla de inicio.
- **Idioma:** castellano; textos centralizados para añadir euskera después.
- **Privacidad:** alta con nombre (o alias), correo y aceptación de condiciones; boletín en casilla aparte, desmarcada, con prueba (fecha) y baja por enlace con token. Aviso visible "PROTOTIPO: datos ficticios".
- **Seguridad:** panel y puesto con contraseñas por variable de entorno; sesión con cookie firmada HttpOnly/SameSite; consultas parametrizadas; escape de HTML; cabeceras de seguridad; límite de intentos. El socio no tiene contraseña: accede con enlace mágico simulado (se muestra en pantalla en modo demo).
- **Accesibilidad:** WCAG 2.2 AA (contraste, objetivos táctiles ≥ 44 px, foco visible, etiquetas); alternativa sin móvil: el comerciante puede dar de alta/buscar por número de socio y el carnet se imprime.
- **Indicadores:** cada uno con fuente, periodo y tipo (observado/estimado); sin cifras de impacto ambiental inventadas.

## Aproximaciones consideradas
1. SSR Node + SQLite (elegida): mínimo de piezas, robusto, despliegue trivial.
2. SPA React + API: más "moderna", más piezas y peor accesibilidad base.
3. Solo maqueta estática: no demuestra nada real.

## Pendiente para el piloto real
Mercado/puestos concretos, responsable de contenidos, texto legal revisado, correo real, alternativa para quien no use móvil.
