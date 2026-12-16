document.addEventListener('click', (e) => {
  if (e.target.closest('[data-print]')) window.print();
});
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
