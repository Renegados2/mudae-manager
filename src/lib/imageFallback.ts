/** Silueta para los personajes cuya imagen no carga (borrada, o el servicio de imágenes caído). */
const PLACEHOLDER = "data:image/svg+xml," + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 90 120"><rect width="90" height="120" fill="#1e1f22"/><g fill="#4e5058"><circle cx="45" cy="48" r="16"/><path d="M15 104c0-20 13-32 30-32s30 12 30 32z"/></g></svg>');

/** Para el evento `error` de una imagen: en lugar del icono de imagen rota del navegador, la silueta. */
export function imageFallback(e: Event): void {
    const img = e.currentTarget as HTMLImageElement;
    img.removeEventListener("error", imageFallback);
    img.src = PLACEHOLDER;
}
