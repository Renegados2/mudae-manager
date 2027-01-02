import { isExample } from "../lib/exampleMode.js";

/** Clave repetida en el script de `index.html`, que la lee antes de pintar la página. */
const KEY = "mudae:has-collection";

/**
 * Enseña la presentación de la portada (texto fijo de `index.html`) en lugar de la cuadrícula, o al revés.
 * Lo recuerda para la próxima visita: así quien ya tiene colección no la ve ni un instante al cargar.
 */
export function showIntro(show: boolean): void {
    // En el ejemplo no se enseña nunca, y no cuenta como tener colección.
    if (isExample) return;
    document.documentElement.toggleAttribute("data-has-collection", !show);
    try {
        if (show) localStorage.removeItem(KEY);
        else localStorage.setItem(KEY, "1");
    } catch {
        // Sin localStorage (cookies bloqueadas) la presentación se ve un instante al cargar.
    }
}
