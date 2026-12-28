/**
 * Auto-scroll mientras se arrastra: cerca del borde superior o inferior del contenedor que hace scroll,
 * desplaza con velocidad proporcional a la cercanía (un requestAnimationFrame mientras dure).
 */

import { prefersReducedMotion, scrollOffset } from "./gridCards.js";

/** Distancia al borde (px) en la que empieza el auto-scroll. */
const SCROLL_ZONE = 80;
/** Velocidad máxima (px por fotograma). */
const SCROLL_MAX = 24;
/** Con prefers-reduced-motion la velocidad se divide por esto. */
const REDUCED_MOTION_DIVISOR = 3;

/**
 * Velocidad de scroll (px por fotograma) para el puntero en `pointerY` dentro de un área visible [`top`, `bottom`]:
 * 0 fuera de las zonas de los bordes; negativa (hacia arriba) cerca de `top`, positiva cerca de `bottom`;
 * crece linealmente al acercarse al borde y nunca pasa de `max` (tampoco con el puntero más allá del borde).
 */
export function scrollSpeed(pointerY: number, top: number, bottom: number, zone: number, max: number): number {
    if (zone <= 0 || bottom <= top) return 0;
    // En un área más pequeña que las dos zonas juntas, cada zona ocupa como mucho la mitad.
    const z = Math.min(zone, (bottom - top) / 2);
    const fromTop = pointerY - top;
    const fromBottom = bottom - pointerY;
    if (fromTop < z) return -Math.min(max, max * (1 - fromTop / z));
    if (fromBottom < z) return Math.min(max, max * (1 - fromBottom / z));
    return 0;
}

/** Elemento que hace scroll en vertical para `el` (medido: primer ancestro con overflow y contenido que desborda), o null si es la ventana. */
export function findScrollContainer(el: HTMLElement): HTMLElement | null {
    for (let node = el.parentElement; node && node !== document.body && node !== document.documentElement; node = node.parentElement) {
        const overflowY = getComputedStyle(node).overflowY;
        if ((overflowY === "auto" || overflowY === "scroll" || overflowY === "overlay") && node.scrollHeight > node.clientHeight) {
            return node;
        }
    }
    return null;
}

export interface AutoScroller {
    /** Actualiza la posición del puntero (ratón o dedo) y arranca el bucle si está en una zona de borde. */
    update(y: number): void;
    /** Para el bucle y cancela el fotograma pendiente. */
    stop(): void;
}

/**
 * Bucle de auto-scroll para un arrastre. `onScroll` se llama tras cada desplazamiento (para recalcular el destino
 * aunque el puntero no se mueva). El bucle se para solo cuando el puntero sale de las zonas o no queda más scroll.
 */
export function createAutoScroller(scroller: HTMLElement | null, onScroll: () => void): AutoScroller {
    let frame: number | null = null;
    let pointerY = 0;
    const max = prefersReducedMotion() ? SCROLL_MAX / REDUCED_MOTION_DIVISOR : SCROLL_MAX;

    const header = document.querySelector(".content-header");

    const bounds = (): { top: number; bottom: number } => {
        // La cabecera se queda fija y tapa el principio de la ventana: el borde de arriba es el suyo.
        if (!scroller) return { top: header?.getBoundingClientRect().bottom ?? 0, bottom: window.innerHeight };
        const r = scroller.getBoundingClientRect();
        return { top: Math.max(r.top, 0), bottom: Math.min(r.bottom, window.innerHeight) };
    };

    const tick = () => {
        frame = null;
        const { top, bottom } = bounds();
        const speed = scrollSpeed(pointerY, top, bottom, SCROLL_ZONE, max);
        if (speed === 0) return;

        const before = scrollOffset(scroller).y;
        if (scroller) scroller.scrollTop += speed; else window.scrollBy(0, speed);
        if (scrollOffset(scroller).y === before) return; // ya no queda más scroll en esa dirección
        onScroll();
        frame = requestAnimationFrame(tick);
    };

    return {
        update(y: number) {
            pointerY = y;
            if (frame === null) frame = requestAnimationFrame(tick);
        },
        stop() {
            if (frame !== null) cancelAnimationFrame(frame);
            frame = null;
        },
    };
}
