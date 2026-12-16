import QRCode from 'qrcode';
import { html, raw, stamp, fechaLarga } from './html.js';

/** Carnet con QR individual. El QR codifica la URL del socio: al escanearlo en el puesto se abre su ficha. */
export async function carnetView(member, baseUrl) {
  const svg = await QRCode.toString(`${baseUrl}/s/${member.numero}`, { type: 'svg', margin: 1, errorCorrectionLevel: 'M' });
  return html`<article class="carnet" aria-label="Carnet de socio">
  <div class="carnet-cabecera"><span class="carnet-titulo">Pasaporte sostenible</span><span class="carnet-sello" aria-hidden="true">${stamp(64)}</span></div>
  <p class="carnet-nombre">${member.nombre}</p>
  <p class="carnet-numero"><span class="solo-lectores">Número de socio: </span>${member.numero}</p>
  <div class="carnet-qr" role="img" aria-label="Código QR del socio ${member.numero}">${raw(svg)}</div>
  <p class="carnet-pie">Socio desde ${fechaLarga(member.creado)}<br>Mercados municipales de Navarra</p></article>`;
}
