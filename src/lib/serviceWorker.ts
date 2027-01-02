/**
 * El texto de `sw.js`, que se genera al compilar (ver vite.config.ts): guarda la web para abrirla sin conexión.
 *
 * Para no dejar a nadie en una versión antigua (que podría no saber abrir los datos de una más nueva), con conexión las páginas
 * se piden siempre a la red, y lo guardado solo se usa si no responde. Cada versión guarda todos sus archivos a la vez, así que
 * sin conexión nunca se mezclan páginas de una con scripts de otra. Las imágenes de los personajes no se guardan.
 */
export function serviceWorker(version: string, files: readonly string[]): string {
    return `const CACHE = "mudae-${version}";
const FILES = ${JSON.stringify(files)};

self.addEventListener("install", event => {
    // "reload": que no entre en la caché una página antigua que el navegador tuviera guardada.
    event.waitUntil(caches.open(CACHE)
        .then(cache => cache.addAll(FILES.map(file => new Request(file, { cache: "reload" }))))
        .then(() => self.skipWaiting()));
});

self.addEventListener("activate", event => {
    event.waitUntil(caches.keys()
        .then(names => Promise.all(names.filter(name => name.startsWith("mudae-") && name !== CACHE).map(name => caches.delete(name))))
        .then(() => self.clients.claim()));
});

self.addEventListener("fetch", event => {
    const { request } = event;
    const url = new URL(request.url);
    if (request.method !== "GET" || url.origin !== location.origin || !FILES.includes(url.pathname)) return;
    const saved = () => caches.match(url.pathname, { cacheName: CACHE, ignoreVary: true });
    // Los de /static/ llevan un hash en el nombre: lo guardado es lo mismo que lo publicado.
    event.respondWith(url.pathname.startsWith("/static/")
        ? saved().then(response => response || fetch(request))
        : fetch(request).catch(() => saved().then(response => response || Response.error())));
});
`;
}
