/**
 * Animación FLIP de un cambio de orden en el DOM: se miden las cards antes (First), se aplica el cambio, se miden
 * después (Last) y cada card se anima desde su sitio anterior con la propiedad `translate` (una propiedad de transform:
 * solo composición, sin layout por fotograma, y no pisa el `transform` que ya usan el hover o `.is-grabbed`).
 *
 * Solo se miden y animan las cards que se le pasan (el llamador pasa las que están cerca del viewport);
 * el resto cambia de sitio sin animación. Con prefers-reduced-motion solo se aplica el cambio.
 */

import { prefersReducedMotion, scrollOffset } from "./gridCards.js";

const FLIP_MS = 200;

/** Cada card guarda qué llamada a flip la animó la última: solo esa le quita la transición al acabar. */
const lastFlip = new WeakMap<HTMLElement, number>();
let flipCount = 0;

/**
 * Aplica `mutate` (que reordena el DOM) animando `elements`. Las posiciones se miden en coordenadas del contenido
 * del `scroller` (null = ventana), así que un scroll dentro de `mutate` (p. ej. `scrollIntoView`) no se anima.
 */
export function flip(elements: HTMLElement[], mutate: () => void, scroller: HTMLElement | null = null): void {
    if (elements.length === 0 || prefersReducedMotion()) {
        mutate();
        return;
    }

    // First: posición visual actual (incluye una animación anterior a medias, para encadenar sin saltos).
    const offset1 = scrollOffset(scroller);
    const first = new Map<HTMLElement, DOMRect>();
    for (const el of elements) first.set(el, el.getBoundingClientRect());

    mutate();

    // Last: sin la animación anterior. Primero todas las escrituras, luego todas las lecturas (un solo layout).
    for (const el of elements) {
        el.style.transition = "none";
        el.style.translate = "";
    }
    const offset2 = scrollOffset(scroller);
    const moved: HTMLElement[] = [];
    for (const el of elements) {
        if (!el.isConnected) continue;
        const a = first.get(el)!;
        const b = el.getBoundingClientRect();
        const dx = (a.left + offset1.x) - (b.left + offset2.x);
        const dy = (a.top + offset1.y) - (b.top + offset2.y);
        if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) {
            el.style.transition = "";
            continue;
        }
        el.style.translate = `${dx}px ${dy}px`;
        moved.push(el);
    }
    if (moved.length === 0) return;

    // El navegador tiene que fijar la posición invertida antes de arrancar la transición.
    void document.body.offsetWidth;
    const id = ++flipCount;
    requestAnimationFrame(() => {
        for (const el of moved) {
            el.style.transition = `translate ${FLIP_MS}ms ease-out`;
            el.style.translate = "";
            lastFlip.set(el, id);
        }
        // Un solo temporizador por llamada (no uno por card).
        window.setTimeout(() => {
            for (const el of moved) {
                if (lastFlip.get(el) !== id) continue; // otra animación más reciente la sigue moviendo
                el.style.transition = "";
                lastFlip.delete(el);
            }
        }, FLIP_MS + 50);
    });
}
