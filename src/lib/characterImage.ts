import { characterImages, removedImages } from "../env.js";
import { imageFallback } from "./imageFallback.js";

/** Pone la imagen de un personaje. Si las imágenes están apagadas o esa se ha retirado, pone un dibujo y no pide nada a la red. */
export function setCharacterImage(img: HTMLImageElement, url: string, name: string): void {
    if (isHidden(url)) {
        img.src = drawing(name);
        return;
    }
    img.addEventListener("error", imageFallback);
    img.src = url;
}

function isHidden(url: string): boolean {
    return !characterImages || new URLSearchParams(location.search).has("no-images") || isRemoved(url, removedImages);
}

/** El enlace guardado lleva el original codificado dentro del del proxy (ver domain/parser.ts): se busca de las dos formas. */
export function isRemoved(url: string, removed: readonly string[]): boolean {
    const link = url.toLowerCase();
    return removed.some(part => [part, encodeURIComponent(part)].some(text => link.includes(text.toLowerCase())));
}

/** Silueta con la inicial del personaje, de un color que depende de su nombre: siempre el mismo. */
function drawing(name: string): string {
    let hue = 0;
    for (const char of name) hue = (hue * 31 + char.codePointAt(0)!) % 360;
    const initial = (/[\p{L}\p{N}]/u.exec(name)?.[0] ?? "?").toUpperCase();
    return "data:image/svg+xml," + encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 90 120"><rect width="90" height="120" fill="hsl(${hue} 32% 26%)"/>`
        + `<g fill="hsl(${hue} 38% 42%)"><circle cx="45" cy="46" r="23"/><path d="M5 120c0-26 17-42 40-42s40 16 40 42z"/></g>`
        + `<text x="45" y="56" text-anchor="middle" font-family="sans-serif" font-size="28" font-weight="700" fill="#fff">${initial}</text></svg>`);
}
