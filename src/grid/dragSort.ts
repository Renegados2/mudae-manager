/**
 * Arrastrar para reordenar las cards de primer nivel del dashboard, con pointer events (ratón, lápiz y táctil por igual).
 *
 * - Ratón/lápiz: el arrastre empieza al moverse `DRAG_THRESHOLD_PX` con el botón pulsado; un clic sin mover sigue
 *   siendo un clic. Táctil: pulsación larga (`LONG_PRESS_MS`); antes de eso el scroll de la página funciona normal.
 * - El "fantasma" es un clon de la card (position: fixed) que sigue al puntero con transform; la card original se
 *   queda en el DOM como hueco y se mueve en vivo (con animación FLIP) a donde caerá.
 * - Sobre el 40 % central de una categoría, un personaje "entra" en ella (tras `INTO_DELAY_MS`); lo hace quien escuche
 *   `DRAG_DROP_EVENT` (ver scripts/script.ts), igual que la barra lateral para soltar sobre un canal.
 * - Cerca de los bordes de la zona con scroll, auto-scroll (utils/autoScroll.ts).
 * - Teclado, modo "agarrar": Espacio coge la card enfocada, las flechas la mueven, Espacio/Enter la sueltan (un único
 *   guardado) y Esc cancela. Comparte con el puntero `persist` y la cola de guardado.
 *
 * `computeReorder` y las decisiones de destino (utils/dropZone.ts) son lógica pura.
 * Cada card de primer nivel debe tener `data-item-id` y `data-item-type` ("character" | "group").
 * Si el contenedor tiene `data-group-id`, las cards pertenecen a esa categoría.
 */

import { announce } from "../lib/announce.js";
import { createAutoScroller, findScrollContainer, AutoScroller } from "./autoScroll.js";
import { containsPoint, ItemType, resolveDrop, Rect, SlotCard } from "./dropZone.js";
import { flip } from "./flip.js";
import {
    GRABBED_CLASS, isTopLevelCard, nameOf, prefersReducedMotion, rowNeighbor, SEARCH_HIDDEN_CLASS,
    topLevelCardOf, topLevelCards, visibleCards,
} from "./gridCards.js";
import { t } from "../i18n/index.js";
import "./drag.css";

export type ReorderHandler = (id: number, newPosition: number) => Promise<void> | void;

/** Se lanza (burbujea) en el contenedor en cada fotograma de un arrastre: dónde está el puntero y qué se arrastra. */
export const DRAG_MOVE_EVENT = "mudae:drag-move";
/**
 * Se lanza al soltar. Es cancelable: quien lo atienda (soltar sobre un canal o dentro de una categoría) llama a
 * `preventDefault()` y entonces la cuadrícula no reordena ni guarda nada.
 */
export const DRAG_DROP_EVENT = "mudae:drag-drop";
/** Se lanza al terminar el arrastre, se haya soltado o cancelado (para quitar resaltados). */
export const DRAG_END_EVENT = "mudae:drag-end";

export interface DragDetail {
    x: number;
    y: number;
    id: number;
    /** Categoría de la que sale, o null si viene del dashboard global. */
    groupId: number | null;
    itemType: ItemType;
}

export interface DropDetail extends DragDetail {
    /** Categoría (card de la cuadrícula) en la que se suelta un personaje, o null. */
    intoGroupId: number | null;
}

const DRAG_THRESHOLD_PX = 6;
const LONG_PRESS_MS = 350;
/** Moverse más que esto antes de la pulsación larga es hacer scroll: se cancela. */
const TOUCH_SLOP_PX = 8;
const INTO_DELAY_MS = 250;
const SETTLE_MS = 150;
/** Margen alrededor del viewport dentro del cual se miden y animan las cards. */
const NEAR_MARGIN = "300px 0px";

const HOLE_CLASS = "is-drag-hole";
const GHOST_CLASS = "drag-ghost";
const BODY_CLASS = "is-card-dragging";
const INTO_CLASS = "is-drop-into";

/**
 * Devuelve el nuevo orden de ids tras mover `movedId` justo antes/después de `targetId`.
 * Devuelve `null` si no hay cambio real (mismo elemento, ids desconocidos o mismo orden).
 * No modifica el array de entrada.
 */
export function computeReorder(
    ids: number[],
    movedId: number,
    targetId: number,
    placeAfter: boolean
): number[] | null {
    if (movedId === targetId) return null;
    if (!ids.includes(movedId) || !ids.includes(targetId)) return null;

    const next = ids.filter(id => id !== movedId);
    const targetIndex = next.indexOf(targetId);
    next.splice(placeAfter ? targetIndex + 1 : targetIndex, 0, movedId);

    return next.every((id, i) => id === ids[i]) ? null : next;
}

function cardId(el: HTMLElement): number {
    return Number(el.dataset.itemId);
}

function itemTypeOf(el: HTMLElement): ItemType {
    return el.dataset.itemType === "group" ? "group" : "character";
}

interface Pending {
    card: HTMLElement;
    pointerId: number;
    touch: boolean;
    startX: number;
    startY: number;
    x: number;
    y: number;
    timer: number | undefined;
}

interface Active {
    card: HTMLElement;
    pointerId: number;
    ghost: HTMLElement;
    /** Posición del puntero dentro de la card al empezar. */
    grab: { x: number; y: number };
    x: number;
    y: number;
    originalOrder: HTMLElement[];
    frame: number | null;
    lastKey: string;
    intoTarget: HTMLElement | null;
    intoPending: { card: HTMLElement; timer: number } | null;
    scroller: HTMLElement | null;
    autoScroll: AutoScroller;
}

export function enableDragSort(container: HTMLElement, onReorder: ReorderHandler): () => void {

    // Las escrituras a la DB se encolan: así dos movimientos seguidos se guardan en orden.
    let queue: Promise<void> = Promise.resolve();
    let version = 0;

    const cards = (): HTMLElement[] => topLevelCards(container);
    const groupId = (): number | null => container.dataset.groupId ? Number(container.dataset.groupId) : null;

    /** Guarda el nuevo puesto de `moved` (ya movido en el DOM). Compartido por puntero y teclado. */
    const persist = (moved: HTMLElement, previousOrder: HTMLElement[]) => {
        const myVersion = ++version;
        const movedId = cardId(moved);
        const newPosition = cards().indexOf(moved) + 1;

        queue = queue
            .then(() => onReorder(movedId, newPosition))
            .catch(err => {
                console.error("dragSort: no se pudo guardar el nuevo orden:", err);
                // Solo revertimos si no hubo otro movimiento después; si lo hubo, el DOM ya es otro.
                if (version === myVersion) {
                    for (const card of previousOrder) {
                        if (card.isConnected) container.appendChild(card);
                    }
                }
            });
    };

    // ---- cards cerca del viewport: las únicas que se miden y se animan (colecciones de miles)
    const near = new Set<Element>();
    const io = typeof IntersectionObserver === "function"
        ? new IntersectionObserver((entries) => {
            for (const entry of entries) {
                if (entry.isIntersecting) near.add(entry.target); else near.delete(entry.target);
            }
        }, { rootMargin: NEAR_MARGIN })
        : null;
    /** Sin recorrer las miles de cards: las del conjunto. Sin IntersectionObserver (navegadores antiguos), todas. */
    const nearCards = (): HTMLElement[] => io
        ? [...near].filter((c): c is HTMLElement => isTopLevelCard(container, c))
        : cards();

    // Incremental: mover una card en el DOM (reordenado en vivo) no debe recorrer las miles que hay.
    const prepared = new WeakSet<Element>();
    const prepareCard = (card: Element) => {
        if (prepared.has(card) || !isTopLevelCard(container, card)) return;
        prepared.add(card);
        io?.observe(card);
        // La imagen se arrastraría sola (arrastre nativo del navegador) y cancelaría el nuestro.
        card.querySelectorAll("img").forEach(img => { img.draggable = false; });
    };
    const prepare = (records: MutationRecord[]) => {
        for (const record of records) {
            record.addedNodes.forEach(node => { if (node instanceof Element) prepareCard(node); });
            record.removedNodes.forEach(node => {
                if (node instanceof Element && !node.isConnected) { io?.unobserve(node); near.delete(node); prepared.delete(node); }
            });
        }
    };

    /** Rectángulo de layout (sin transforms: ni el FLIP en curso ni el hover) en coordenadas del viewport. */
    const layoutRect = (el: HTMLElement, base: DOMRect): Rect => ({
        left: base.left + container.clientLeft + el.offsetLeft,
        top: base.top + container.clientTop + el.offsetTop,
        width: el.offsetWidth,
        height: el.offsetHeight,
    });

    // ---- puntero
    let pending: Pending | null = null;
    let active: Active | null = null;
    let settle: { timer: number; done: () => void } | null = null;

    const detailOf = (a: Active): DragDetail => ({
        x: a.x, y: a.y, id: cardId(a.card), groupId: groupId(), itemType: itemTypeOf(a.card),
    });
    const emit = (type: string, detail: DragDetail | DropDetail, cancelable = false): boolean =>
        container.dispatchEvent(new CustomEvent(type, { detail, bubbles: true, cancelable }));

    const finishSettle = () => {
        if (!settle) return;
        window.clearTimeout(settle.timer);
        const done = settle.done;
        settle = null;
        done();
    };

    const clearInto = (a: Active) => {
        if (a.intoPending) window.clearTimeout(a.intoPending.timer);
        a.intoPending = null;
        if (a.intoTarget) {
            a.intoTarget.classList.remove(INTO_CLASS);
            delete a.intoTarget.dataset.dropLabel;
            a.intoTarget = null;
        }
    };

    /** El fantasma está en (0, 0) del viewport: se coloca con un único transform (sin layout). */
    const ghostTransform = (x: number, y: number, scale: number) =>
        `translate3d(${x}px, ${y}px, 0) scale(${scale})`;

    const insideContainer = (x: number, y: number): boolean => containsPoint(container.getBoundingClientRect(), x, y);

    /** Decide el destino con el puntero actual y mueve el hueco (o resalta la categoría). */
    const updateTarget = (a: Active) => {
        const base = container.getBoundingClientRect();
        if (!containsPoint(base, a.x, a.y)) {
            clearInto(a);
            a.lastKey = "";
            return; // fuera de la cuadrícula el hueco se queda donde está
        }

        const candidates = nearCards().filter(c => !c.classList.contains(SEARCH_HIDDEN_CLASS));
        const byId = new Map(candidates.map(c => [cardId(c), c]));
        const slots: SlotCard[] = candidates.map(c => ({ id: cardId(c), type: itemTypeOf(c), rect: layoutRect(c, base) }));
        const decision = resolveDrop(slots, a.x, a.y, cardId(a.card), itemTypeOf(a.card), container.dataset.layout === "list");

        if (decision.kind === "into") {
            const target = byId.get(decision.targetId);
            if (!target || target === a.intoTarget || target === a.intoPending?.card) return;
            clearInto(a);
            // Un retardo: pasar rápido por encima de una categoría no la activa.
            const timer = window.setTimeout(() => {
                if (active !== a) return;
                a.intoPending = null;
                a.intoTarget = target;
                target.classList.add(INTO_CLASS);
                target.dataset.dropLabel = t.drag.addTo(nameOf(target));
            }, INTO_DELAY_MS);
            a.intoPending = { card: target, timer };
            a.lastKey = "";
            return;
        }

        clearInto(a);
        if (decision.kind === "none") return;

        const key = `${decision.targetId}:${decision.after}`;
        if (key === a.lastKey) return; // mismo destino que en el fotograma anterior: no se toca el DOM
        a.lastKey = key;

        const target = byId.get(decision.targetId);
        if (!target) return;
        // Ya está justo ahí: nada que mover (comprobación O(1), sin recorrer la colección).
        if ((decision.after ? target.nextElementSibling : target.previousElementSibling) === a.card) return;
        flip(candidates, () => {
            if (decision.after) target.after(a.card); else target.before(a.card);
        }, a.scroller);
    };

    const frame = () => {
        const a = active;
        if (!a) return;
        a.frame = null;
        if (!a.card.isConnected) { cancel(); return; } // un repintado se llevó la card
        a.ghost.style.transform = ghostTransform(a.x - a.grab.x, a.y - a.grab.y, 1.04);
        emit(DRAG_MOVE_EVENT, detailOf(a));
        updateTarget(a);
    };

    const scheduleFrame = () => {
        if (active && active.frame === null) active.frame = requestAnimationFrame(frame);
    };

    const start = (p: Pending) => {
        const card = p.card;
        const rect = card.getBoundingClientRect();

        const ghost = card.cloneNode(true) as HTMLElement;
        ghost.removeAttribute("id");
        ghost.querySelectorAll("[id]").forEach(el => el.removeAttribute("id"));
        // El clon no es una card: ni la búsqueda, ni el teclado, ni el arrastre deben verlo.
        for (const attr of ["data-item-id", "tabindex", "role", "aria-label"]) ghost.removeAttribute(attr);
        ghost.classList.remove(GRABBED_CLASS, SEARCH_HIDDEN_CLASS);
        ghost.classList.add(GHOST_CLASS);
        if (container.dataset.layout === "list") ghost.classList.add("in-list");
        ghost.setAttribute("aria-hidden", "true");
        ghost.style.translate = "";
        ghost.style.transition = "";
        ghost.style.width = `${rect.width}px`;
        ghost.style.height = `${rect.height}px`;

        const scroller = findScrollContainer(container);
        const a: Active = {
            card,
            pointerId: p.pointerId,
            ghost,
            grab: { x: p.x - rect.left, y: p.y - rect.top },
            x: p.x,
            y: p.y,
            originalOrder: cards(),
            frame: null,
            lastKey: "",
            intoTarget: null,
            intoPending: null,
            scroller,
            autoScroll: createAutoScroller(scroller, () => scheduleFrame()),
        };
        pending = null;
        active = a;

        ghost.style.transform = ghostTransform(rect.left, rect.top, 1.04);
        document.body.appendChild(ghost);
        card.classList.add(HOLE_CLASS);
        document.body.classList.add(BODY_CLASS);
        window.getSelection?.()?.removeAllRanges();
        try { card.setPointerCapture(p.pointerId); } catch { /* el puntero ya no existe */ }
        if (p.touch && typeof navigator.vibrate === "function") navigator.vibrate(15);

        emit(DRAG_MOVE_EVENT, detailOf(a));
        a.autoScroll.update(a.y);
    };

    /** Quita el fantasma (animándolo hasta `to` o desvaneciéndolo) y luego el aspecto de hueco. */
    const settleGhost = (a: Active, to: "hole" | "fade") => {
        const done = () => {
            a.ghost.remove();
            a.card.classList.remove(HOLE_CLASS);
        };
        if (prefersReducedMotion() || !a.card.isConnected) { done(); return; }

        a.ghost.style.transition = `transform ${SETTLE_MS}ms ease-out, opacity ${SETTLE_MS}ms ease-out`;
        if (to === "hole") {
            const r = layoutRect(a.card, container.getBoundingClientRect());
            a.ghost.style.transform = ghostTransform(r.left, r.top, 1);
        } else {
            a.ghost.style.opacity = "0";
            a.ghost.style.transform = ghostTransform(a.x - a.grab.x, a.y - a.grab.y, 0.9);
        }
        settle = { timer: window.setTimeout(finishSettle, SETTLE_MS), done };
    };

    /** Deja de escuchar el puntero y limpia el estado del arrastre (sin decidir qué pasa con el orden). */
    const teardown = (a: Active) => {
        if (a.frame !== null) cancelAnimationFrame(a.frame);
        a.frame = null;
        a.autoScroll.stop();
        clearInto(a);
        try { a.card.releasePointerCapture(a.pointerId); } catch { /* ya liberado */ }
        document.body.classList.remove(BODY_CLASS);
        active = null;
        unlisten();
    };

    /** Devuelve la card a su sitio original (solo se movió ella: basta con ponerla antes de su antiguo vecino). */
    const restoreOrder = (a: Active, animate: boolean) => {
        const i = a.originalOrder.indexOf(a.card);
        const nextSibling = a.originalOrder.slice(i + 1).find(c => c.isConnected) ?? null;
        if (a.card.nextElementSibling === nextSibling && (nextSibling || a.card === container.lastElementChild)) return;
        const put = () => {
            if (nextSibling) container.insertBefore(a.card, nextSibling); else container.appendChild(a.card);
        };
        if (animate && a.card.isConnected) flip(nearCards(), put, a.scroller); else if (a.card.isConnected) put();
    };

    /** Esc, pointercancel, perder el foco de la ventana: el orden vuelve al original y no se guarda nada. */
    function cancel() {
        if (pending) { cancelPending(); return; }
        const a = active;
        if (!a) return;
        teardown(a);
        restoreOrder(a, true);
        settleGhost(a, "hole");
        emit(DRAG_END_EVENT, detailOf(a));
    }

    const drop = (a: Active) => {
        // Antes de teardown, que quita el resaltado (y con él la categoría de destino).
        const intoTarget = a.intoTarget;
        const detail: DropDetail = { ...detailOf(a), intoGroupId: intoTarget ? cardId(intoTarget) : null };
        teardown(a);
        suppressClick = true;
        // Quien atienda el soltar (categoría de la cuadrícula o canal de la barra lateral) lo cancela.
        const handled = !emit(DRAG_DROP_EVENT, detail, true);
        const now = cards();
        const changed = now.some((c, i) => c !== a.originalOrder[i]);

        if (handled) {
            restoreOrder(a, false); // se repinta enseguida con los datos nuevos
            settleGhost(a, "fade");
        } else if (!intoTarget && changed && insideContainer(a.x, a.y)) {
            persist(a.card, a.originalOrder);
            settleGhost(a, "hole");
            announce(t.drag.moved(nameOf(a.card), t.drag.position(now.indexOf(a.card) + 1, now.length)));
        } else {
            restoreOrder(a, true); // soltar fuera de la cuadrícula (o sobre una categoría que nadie atiende)
            settleGhost(a, "hole");
        }
        emit(DRAG_END_EVENT, detail);
    };

    const cancelPending = () => {
        if (pending) window.clearTimeout(pending.timer);
        pending = null;
        unlisten();
    };

    /**
     * Tras soltar, el navegador lanza un click (sobre la card o donde se soltó): no debe abrir la categoría ni pulsar
     * nada. Se bloquea el siguiente click; si no llega ninguno (táctil), el siguiente pointerdown quita el bloqueo.
     */
    let suppressClick = false;
    const onClickAfterDrop = (e: MouseEvent) => {
        if (!suppressClick) return;
        suppressClick = false;
        e.preventDefault();
        e.stopPropagation();
    };

    const clearClickSuppression = () => { suppressClick = false; };

    const onPointerDown = (e: PointerEvent) => {
        if (pending || active || grabbed || !e.isPrimary) return;
        if (e.pointerType === "mouse" && e.button !== 0) return;
        const t = e.target;
        if (t instanceof Element && t.closest("button, a, input, select, textarea, [contenteditable]")) return;
        const card = topLevelCardOf(container, t);
        if (!card || card.classList.contains(SEARCH_HIDDEN_CLASS)) return;

        finishSettle();
        const touch = e.pointerType === "touch";
        const p: Pending = {
            card, pointerId: e.pointerId, touch,
            startX: e.clientX, startY: e.clientY, x: e.clientX, y: e.clientY,
            timer: undefined,
        };
        if (touch) {
            p.timer = window.setTimeout(() => { if (pending === p) start(p); }, LONG_PRESS_MS);
        }
        pending = p;
        listen();
    };

    const onPointerMove = (e: PointerEvent) => {
        if (pending && e.pointerId === pending.pointerId) {
            const p = pending;
            p.x = e.clientX;
            p.y = e.clientY;
            const distance = Math.hypot(p.x - p.startX, p.y - p.startY);
            if (p.touch) {
                if (distance > TOUCH_SLOP_PX) cancelPending(); // está haciendo scroll
            } else if (distance >= DRAG_THRESHOLD_PX) {
                start(p);
                scheduleFrame();
            }
            return;
        }
        const a = active;
        if (!a || e.pointerId !== a.pointerId) return;
        a.x = e.clientX;
        a.y = e.clientY;
        a.autoScroll.update(a.y);
        scheduleFrame();
    };

    const onPointerUp = (e: PointerEvent) => {
        if (pending && e.pointerId === pending.pointerId) { cancelPending(); return; } // fue un clic
        if (active && e.pointerId === active.pointerId) {
            active.x = e.clientX;
            active.y = e.clientY;
            drop(active);
        }
    };

    const onPointerCancel = (e: PointerEvent) => {
        if ((pending && e.pointerId === pending.pointerId) || (active && e.pointerId === active.pointerId)) cancel();
    };

    const onEscape = (e: KeyboardEvent) => {
        if (e.key !== "Escape" || (!pending && !active)) return;
        e.preventDefault();
        e.stopPropagation(); // que no llegue a la cuadrícula (Esc vuelve al dashboard desde un canal)
        cancel();
    };

    // Con el dedo: una vez agarrada la card, el gesto no debe desplazar la página. Tiene que ser un listener no
    // pasivo ya registrado al empezar el toque (el navegador decide al tocar si puede hacer scroll sin esperar).
    const onTouchMove = (e: TouchEvent) => {
        if (active && e.cancelable) e.preventDefault();
    };
    // La pulsación larga abriría el menú contextual (sobre todo en imágenes).
    const onContextMenu = (e: Event) => {
        if (pending?.touch || active) e.preventDefault();
    };

    let listening = false;
    function listen() {
        if (listening) return;
        listening = true;
        document.addEventListener("pointermove", onPointerMove, true);
        document.addEventListener("pointerup", onPointerUp, true);
        document.addEventListener("pointercancel", onPointerCancel, true);
        document.addEventListener("keydown", onEscape, true);
        window.addEventListener("blur", cancel);
    }
    function unlisten() {
        if (!listening) return;
        listening = false;
        document.removeEventListener("pointermove", onPointerMove, true);
        document.removeEventListener("pointerup", onPointerUp, true);
        document.removeEventListener("pointercancel", onPointerCancel, true);
        document.removeEventListener("keydown", onEscape, true);
        window.removeEventListener("blur", cancel);
    }

    // ---- teclado: modo "agarrar"
    let grabbed: HTMLElement | null = null;
    let grabScroller: HTMLElement | null = null; // se mide una vez al agarrar, no en cada flecha
    let snapshot: HTMLElement[] = [];
    let moving = false; // mover un nodo en el DOM le quita el foco un instante: no es "salir" de la card

    const position = (el: HTMLElement) => t.drag.position(cards().indexOf(el) + 1, cards().length);

    const release = () => {
        grabbed?.classList.remove(GRABBED_CLASS);
        grabbed = null;
        snapshot = [];
    };

    const restore = (card: HTMLElement, order: HTMLElement[]) => {
        moving = true;
        flip(nearCards(), () => {
            for (const c of order) if (c.isConnected) container.appendChild(c);
        }, grabScroller);
        if (card.isConnected) card.focus();
        moving = false;
    };

    const grab = (card: HTMLElement) => {
        grabbed = card;
        grabScroller = findScrollContainer(container);
        snapshot = cards();
        card.classList.add(GRABBED_CLASS);
        announce(t.drag.grabbed(nameOf(card), position(card)));
    };

    const moveGrabbed = (card: HTMLElement, key: string) => {
        const visible = visibleCards(container);
        const i = visible.indexOf(card);
        let target: HTMLElement | null | undefined;
        let after = false;

        if (key === "ArrowLeft") { target = visible[i - 1]; }
        else if (key === "ArrowRight") { target = visible[i + 1]; after = true; }
        else if (key === "ArrowUp") { target = rowNeighbor(container, card, "up"); }
        else if (key === "ArrowDown") { target = rowNeighbor(container, card, "down"); after = true; }
        else if (key === "Home") { target = visible[0]; }
        else if (key === "End") { target = visible[visible.length - 1]; after = true; }
        if (!target || target === card) return;

        const to = target;
        moving = true;
        // El scroll a la card va dentro del cambio: FLIP mide en coordenadas del contenido y no anima ese scroll.
        flip(nearCards(), () => {
            if (after) to.after(card); else to.before(card);
            card.focus({ preventScroll: true });
            card.scrollIntoView?.({ block: "nearest" });
        }, grabScroller);
        moving = false;
        announce(t.drag.at(nameOf(card), position(card)));
    };

    const onKeyDown = (e: KeyboardEvent) => {
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        if (grabbed && !grabbed.isConnected) release(); // un repintado se lo llevó

        if (grabbed) {
            const card = grabbed;
            // Mientras hay algo agarrado, ninguna otra tecla debe llegar a la card (Enter abriría la categoría).
            e.stopPropagation();
            if (e.key === " " || e.key === "Enter") {
                e.preventDefault();
                const previous = snapshot;
                const changed = cards().some((c, i) => c !== previous[i]);
                release();
                if (changed) {
                    persist(card, previous);
                    announce(t.drag.dropped(nameOf(card), position(card)));
                } else {
                    announce(t.drag.unchanged(nameOf(card)));
                }
            } else if (e.key === "Escape") {
                e.preventDefault();
                const previous = snapshot;
                release();
                restore(card, previous);
                announce(t.drag.cancelledAt(nameOf(card), position(card)));
            } else if (e.key.startsWith("Arrow") || e.key === "Home" || e.key === "End") {
                e.preventDefault();
                moveGrabbed(card, e.key);
            } else if (e.key !== "Tab") {
                e.preventDefault();
            }
            return;
        }

        if (e.key !== " " || e.repeat || active) return;
        const card = e.target;
        if (isTopLevelCard(container, card)) {
            e.preventDefault(); // Espacio no debe desplazar la página
            grab(card);
        }
    };

    const onFocusOut = (e: FocusEvent) => {
        if (!grabbed || moving || e.target !== grabbed) return;
        const card = grabbed;
        const previous = snapshot;
        release();
        restore(card, previous); // salir de la card sin soltarla equivale a cancelar
        announce(t.drag.cancelled);
    };

    const observer = new MutationObserver(prepare);
    observer.observe(container, { childList: true });
    cards().forEach(prepareCard);

    container.addEventListener("pointerdown", onPointerDown);
    container.addEventListener("touchmove", onTouchMove, { passive: false });
    container.addEventListener("contextmenu", onContextMenu);
    container.addEventListener("keydown", onKeyDown, true);
    container.addEventListener("focusout", onFocusOut);
    window.addEventListener("click", onClickAfterDrop, true);
    window.addEventListener("pointerdown", clearClickSuppression, true);

    return () => {
        cancel();
        finishSettle();
        observer.disconnect();
        io?.disconnect();
        container.removeEventListener("pointerdown", onPointerDown);
        container.removeEventListener("touchmove", onTouchMove);
        container.removeEventListener("contextmenu", onContextMenu);
        container.removeEventListener("keydown", onKeyDown, true);
        container.removeEventListener("focusout", onFocusOut);
        window.removeEventListener("click", onClickAfterDrop, true);
        window.removeEventListener("pointerdown", clearClickSuppression, true);
        release();
    };
}
