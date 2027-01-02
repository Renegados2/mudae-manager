/** Guarda la web para abrirla sin conexión y poder instalarla (ver serviceWorker.ts). Solo en la web compilada: `sw.js` no existe en desarrollo. */
if (import.meta.env.PROD && "serviceWorker" in navigator) {
    navigator.serviceWorker.register("/sw.js").catch(() => { }); // sin él, la web funciona igual con conexión
}
