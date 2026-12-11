/** Utilidades compartidas por el drag & drop, el teclado y la búsqueda para trabajar con las cards del dashboard. */

export const CARD_SELECTOR = "[data-item-id]";
export const SEARCH_HIDDEN_CLASS = "is-search-hidden";
export const GRABBED_CLASS = "is-grabbed";

/** ¿Es `el` una card de primer nivel (hija directa del contenedor)? */
export function isTopLevelCard(container: HTMLElement, el: unknown): el is HTMLElement {
    return el instanceof HTMLElement && el.parentElement === container && el.matches(CARD_SELECTOR);
}

/** Nombre de una card para mensajes y anuncios (`data-item-name`, o la primera línea de `data-search`). */
export function nameOf(card: HTMLElement, fallback = "item"): string {
    return card.dataset.itemName ?? card.dataset.search?.split("\n")[0] ?? fallback;
}

/** Cards de primer nivel del contenedor, en el orden del DOM. */
export function topLevelCards(container: HTMLElement): HTMLElement[] {
    return Array.from(container.children).filter(
        (c): c is HTMLElement => c instanceof HTMLElement && c.matches(CARD_SELECTOR)
    );
}

/** Las que no están ocultas por la búsqueda. */
export function visibleCards(container: HTMLElement): HTMLElement[] {
    return topLevelCards(container).filter(c => !c.classList.contains(SEARCH_HIDDEN_CLASS));
}

/** Card de primer nivel que contiene al nodo (sube desde elementos internos o desde cards anidadas). */
export function topLevelCardOf(container: HTMLElement, node: EventTarget | null): HTMLElement | null {
    let el = node instanceof Element ? node.closest<HTMLElement>(CARD_SELECTOR) : null;
    while (el && el.parentElement !== container) {
        el = el.parentElement ? el.parentElement.closest<HTMLElement>(CARD_SELECTOR) : null;
    }
    return el;
}

/**
 * La card de la fila de arriba/abajo más cercana en horizontal a `from`, o null si no hay más filas.
 * Se decide por geometría (las filas dependen del ancho de pantalla) y por el centro vertical, para que un
 * `translateY` de hover no cambie de fila a una card.
 */
export function rowNeighbor(container: HTMLElement, from: HTMLElement, direction: "up" | "down"): HTMLElement | null {
    const origin = from.getBoundingClientRect();
    const originX = origin.left + origin.width / 2;
    const originY = origin.top + origin.height / 2;

    const others = visibleCards(container)
        .filter(c => c !== from)
        .map(card => {
            const r = card.getBoundingClientRect();
            return { card, x: r.left + r.width / 2, y: r.top + r.height / 2 };
        })
        .filter(c => direction === "down" ? c.y > originY + origin.height / 2 : c.y < originY - origin.height / 2);
    if (others.length === 0) return null;

    const rowY = others.reduce((best, c) => Math.abs(c.y - originY) < Math.abs(best - originY) ? c.y : best, others[0].y);
    const row = others.filter(c => Math.abs(c.y - rowY) < 10);
    return row.reduce((best, c) => Math.abs(c.x - originX) < Math.abs(best.x - originX) ? c : best).card;
}

/** Desplazamiento actual del scroller (null = ventana), para medir posiciones independientes del scroll. */
export function scrollOffset(scroller: HTMLElement | null): { x: number; y: number } {
    return scroller ? { x: scroller.scrollLeft, y: scroller.scrollTop } : { x: window.scrollX, y: window.scrollY };
}

export function prefersReducedMotion(): boolean {
    return typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
