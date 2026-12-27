// helpers de DOM de los tests (cuadrícula con layout simulado, punteros, fotogramas)
// Riesgo que cubre: ninguno por sí mismo; jsdom no calcula layout y aquí se simula una cuadrícula fija.

/** Medidas de la cuadrícula simulada: cards de W×H con separación G, la cuadrícula empieza en (0, TOP). */
export const W = 100, H = 140, G = 10, TOP = 200;

/** Cards de primer nivel del contenedor, en el orden del DOM. */
export const cardsOf = (container) => Array.from(container.children).filter(c => c.dataset.itemId !== undefined);
/** Orden actual de ids. */
export const order = (container) => cardsOf(container).map(c => Number(c.dataset.itemId));

/**
 * Cuadrícula de `items` ({ id, type }) en `cols` columnas, con layout simulado: la posición de cada card se calcula
 * de su índice actual en el DOM (como haría el navegador tras reordenar).
 */
export function makeGrid(items, cols = 3) {
    const container = document.createElement("div");
    container.className = "card-grid";
    container.id = "character-card-container";
    const rows = () => Math.max(1, Math.ceil(cardsOf(container).length / cols));
    container.getBoundingClientRect = () => {
        const width = cols * (W + G) - G, height = rows() * (H + G) - G;
        return { left: 0, top: TOP, right: width, bottom: TOP + height, width, height, x: 0, y: TOP };
    };
    for (const { id, type = "character", name = `Item ${id}` } of items) {
        const card = document.createElement("div");
        card.dataset.itemId = String(id);
        card.dataset.itemType = type;
        card.dataset.itemName = name;
        card.tabIndex = -1;
        const shell = document.createElement("div");
        shell.className = "shell";
        card.appendChild(shell);
        const pos = () => {
            const i = cardsOf(container).indexOf(card);
            return { left: (i % cols) * (W + G), top: Math.floor(i / cols) * (H + G) };
        };
        Object.defineProperties(card, {
            offsetLeft: { get: () => pos().left },
            offsetTop: { get: () => pos().top },
            offsetWidth: { get: () => W },
            offsetHeight: { get: () => H },
        });
        card.getBoundingClientRect = () => {
            const p = pos();
            return { left: p.left, top: TOP + p.top, right: p.left + W, bottom: TOP + p.top + H, width: W, height: H, x: p.left, y: TOP + p.top };
        };
        container.appendChild(card);
    }
    document.body.appendChild(container);
    return container;
}

/** Centro de la card `id` en coordenadas del viewport. */
export function centerOf(container, id) {
    const card = cardsOf(container).find(c => c.dataset.itemId === String(id));
    const r = card.getBoundingClientRect();
    return { x: r.left + W / 2, y: r.top + H / 2, card };
}

/** Evento de puntero (jsdom no tiene PointerEvent: se construye sobre MouseEvent). */
export function pointer(type, target, { x, y, id = 1, pointerType = "mouse", button = 0 } = {}) {
    const ev = new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, button });
    Object.defineProperties(ev, {
        pointerId: { value: id },
        pointerType: { value: pointerType },
        isPrimary: { value: true },
    });
    target.dispatchEvent(ev);
    return ev;
}

/** Ejecuta los fotogramas pendientes (los que se pidan dentro, en la siguiente vuelta) hasta `max` vueltas. */
export function flushFrames(max = 1) {
    for (let n = 0; n < max && globalThis.__frames.size > 0; n++) {
        const pending = [...globalThis.__frames.entries()];
        globalThis.__frames.clear();
        for (const [, cb] of pending) cb(performance.now());
    }
}

/** Número de requestAnimationFrame pendientes. */
export const pendingFrames = () => globalThis.__frames.size;

/** Mueve el puntero por `points` (cada uno corre su fotograma, como en el navegador). */
export function moveThrough(points, opts = {}) {
    for (const p of points) {
        pointer("pointermove", document, { ...opts, ...p });
        flushFrames();
    }
}

/** Espera a que terminen las promesas y temporizadores inmediatos (la cola de guardado es asíncrona). */
export const settle = () => new Promise(resolve => setTimeout(resolve, 10));

/** Deja el documento limpio entre tests. */
export function resetDom() {
    document.body.replaceChildren();
    globalThis.__frames.clear();
    document.body.className = "";
}
