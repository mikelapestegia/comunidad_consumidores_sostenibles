document.addEventListener('click', (e) => {
  if (e.target.closest('[data-print]')) window.print();
});
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});

// App móvil: botón para instalar la PWA en la pantalla de inicio (Android/Chrome y escritorio).
(function () {
  let evGuardado = null;
  const boton = document.createElement('button');
  boton.type = 'button';
  boton.className = 'boton boton-claro instalar-app';
  boton.hidden = true;
  boton.textContent = 'Instalar app';
  boton.addEventListener('click', async () => {
    if (!evGuardado) return;
    evGuardado.prompt();
    const r = await evGuardado.userChoice.catch(() => null);
    if (r && r.outcome === 'accepted') boton.hidden = true;
    evGuardado = null;
  });
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    evGuardado = e;
    const zona = document.querySelector('.cabecera-fila') || document.querySelector('.acciones');
    if (zona) zona.appendChild(boton); else document.body.prepend(boton);
    boton.hidden = false;
  });
  window.addEventListener('appinstalled', () => { boton.hidden = true; evGuardado = null; });
  // En iOS Safari no existe beforeinstallprompt: se guía al usuario con el menú Compartir.
  const esIOS = /iphone|ipad|ipod/.test(navigator.userAgent) && !window.MSStream;
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  if (esIOS && !standalone && !localStorage.getItem('ios-instalar-descartado')) {
    const aviso = document.createElement('div');
    aviso.className = 'nota ios-instalar';
    aviso.innerHTML = '📲 Para tenerla como app: toca <strong>Compartir</strong> ▸ <strong>Añadir a pantalla de inicio</strong>.' +
      '<button type="button" class="enlace cerrar-ios" aria-label="Cerrar aviso">Cerrar</button>';
    aviso.querySelector('.cerrar-ios').addEventListener('click', () => {
      aviso.remove(); localStorage.setItem('ios-instalar-descartado', '1');
    });
    (document.querySelector('main') || document.body).prepend(aviso);
  }
})();
