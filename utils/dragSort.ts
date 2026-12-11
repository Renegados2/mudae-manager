/**
 * Drag & drop para reordenar las cards de primer nivel del dashboard.
 *
 * - `computeReorder` es lógica pura (sin DOM) para poder testearla aislada.
 * - `enableDragSort` engancha los eventos HTML5 de drag & drop al contenedor y, para teclado, el modo "agarrar":
 *   Espacio coge la card enfocada, las flechas la mueven, Espacio/Enter la sueltan (un único guardado) y Esc cancela.
 *
 * Cada card de primer nivel debe tener `data-item-id` y `data-item-type` ("character" | "group").
 * Si el contenedor tiene `data-group-id`, las cards pertenecen a esa categoría.
 */

import { announce } from "./announce.js";
import { CARD_SELECTOR, GRABBED_CLASS, rowNeighbor, topLevelCardOf, topLevelCards, visibleCards } from "./gridCards.js";

export type ReorderHandler = (id: number, newPosition: number) => Promise<void> | void;

/** Tipo MIME del arrastre de un personaje (para soltarlo en la barra lateral). El tipo del item va en el nombre
 *  porque en `dragover` solo se pueden leer los tipos, no los datos. */
export const CHARACTER_MIME = "application/x-mudae-character";

export interface DragPayload {
    id: number;
    /** Categoría de la que sale, o null si viene del dashboard global. */
    groupId: number | null;
}

const CLASS_DRAGGING = "is-dragging";
const CLASS_BEFORE = "drop-before";
const CLASS_AFTER = "drop-after";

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

export function enableDragSort(container: HTMLElement, onReorder: ReorderHandler): () => void {
    let dragged: HTMLElement | null = null;
    let indicator: HTMLElement | null = null;

    // Las escrituras a la DB se encolan: changePosition hace leer-modificar-escribir
    // y dos llamadas solapadas se pisarían entre sí.
    let queue: Promise<void> = Promise.resolve();
    let version = 0;

    const cards = (): HTMLElement[] => topLevelCards(container);
    const resolveTopLevel = (node: EventTarget | null): HTMLElement | null => topLevelCardOf(container, node);
    const nameOf = (el: HTMLElement): string => el.dataset.itemName ?? el.dataset.search?.split("\n")[0] ?? "item";

    /** Guarda el nuevo puesto de `moved` (ya movido en el DOM). Compartido por ratón y teclado. */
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

    const prepare = () => {
        for (const card of cards()) {
            card.draggable = true;
            // Si no, arrastrar sobre la imagen arrastra la imagen y no la card.
            card.querySelectorAll("img").forEach(img => { img.draggable = false; });
        }
    };

    const clearIndicator = () => {
        if (indicator) {
            indicator.classList.remove(CLASS_BEFORE, CLASS_AFTER);
            indicator = null;
        }
    };

    const reset = () => {
        clearIndicator();
        dragged?.classList.remove(CLASS_DRAGGING);
        dragged = null;
    };

    // Todas las cards comparten fila en la cuadrícula: antes/después según la mitad horizontal.
    const dropPlacement = (e: DragEvent, target: HTMLElement): boolean => {
        const rect = target.getBoundingClientRect();
        return e.clientX > rect.left + rect.width / 2;
    };

    const onDragStart = (e: DragEvent) => {
        const card = e.target instanceof Element ? e.target.closest<HTMLElement>(CARD_SELECTOR) : null;
        // Solo arrastramos cards de primer nivel (las anidadas ya se tratarán con categorías).
        if (!card || card.parentElement !== container) return;

        dragged = card;
        if (e.dataTransfer) {
            e.dataTransfer.effectAllowed = "move";
            e.dataTransfer.setData("text/plain", card.dataset.itemId ?? ""); // Firefox lo exige
            const payload: DragPayload = {
                id: cardId(card),
                groupId: container.dataset.groupId ? Number(container.dataset.groupId) : null,
            };
            e.dataTransfer.setData(`application/x-mudae-${card.dataset.itemType ?? "character"}`, JSON.stringify(payload));
        }
        // Diferido para que el "fantasma" del drag no salga ya atenuado.
        setTimeout(() => { if (dragged === card) card.classList.add(CLASS_DRAGGING); }, 0);
    };

    const onDragOver = (e: DragEvent) => {
        if (!dragged) return; // drags ajenos (archivos, texto...) no se tocan
        const target = resolveTopLevel(e.target);
        if (!target || target === dragged) {
            clearIndicator();
            return;
        }

        e.preventDefault(); // necesario para permitir el drop
        if (e.dataTransfer) e.dataTransfer.dropEffect = "move";

        const after = dropPlacement(e, target);
        if (indicator !== target) clearIndicator();
        target.classList.toggle(CLASS_BEFORE, !after);
        target.classList.toggle(CLASS_AFTER, after);
        indicator = target;
    };

    const onDragLeave = (e: DragEvent) => {
        const to = e.relatedTarget;
        if (!(to instanceof Node) || !container.contains(to)) clearIndicator();
    };

    const onDrop = (e: DragEvent) => {
        if (!dragged) return;
        e.preventDefault();

        const moved = dragged;
        const target = resolveTopLevel(e.target);
        const previousOrder = cards();
        const placeAfter = target ? dropPlacement(e, target) : false;
        const next = target
            ? computeReorder(previousOrder.map(cardId), cardId(moved), cardId(target), placeAfter)
            : null;

        reset();
        if (!next || !target) return;

        // Optimista: movemos el DOM ya y persistimos después.
        if (placeAfter) target.after(moved); else target.before(moved);
        persist(moved, previousOrder);
    };

    // ---- teclado: modo "agarrar"
    let grabbed: HTMLElement | null = null;
    let snapshot: HTMLElement[] = [];
    let moving = false; // mover un nodo en el DOM le quita el foco un instante: no es "salir" de la card

    const position = (el: HTMLElement) => `position ${cards().indexOf(el) + 1} of ${cards().length}`;

    const release = () => {
        grabbed?.classList.remove(GRABBED_CLASS);
        grabbed = null;
        snapshot = [];
    };

    const restore = (card: HTMLElement, order: HTMLElement[]) => {
        moving = true;
        for (const c of order) if (c.isConnected) container.appendChild(c);
        if (card.isConnected) card.focus();
        moving = false;
    };

    const grab = (card: HTMLElement) => {
        grabbed = card;
        snapshot = cards();
        card.classList.add(GRABBED_CLASS);
        announce(`${nameOf(card)} grabbed, ${position(card)}. Arrow keys move it, Space drops it, Escape cancels.`);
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

        moving = true;
        if (after) target.after(card); else target.before(card);
        card.focus();
        moving = false;
        announce(`${nameOf(card)}, ${position(card)}`);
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
                    announce(`${nameOf(card)} dropped at ${position(card)}.`);
                } else {
                    announce(`${nameOf(card)} dropped, order unchanged.`);
                }
            } else if (e.key === "Escape") {
                e.preventDefault();
                const previous = snapshot;
                release();
                restore(card, previous);
                announce(`Reorder cancelled. ${nameOf(card)} back at ${position(card)}.`);
            } else if (e.key.startsWith("Arrow") || e.key === "Home" || e.key === "End") {
                e.preventDefault();
                moveGrabbed(card, e.key);
            } else if (e.key !== "Tab") {
                e.preventDefault();
            }
            return;
        }

        if (e.key !== " " || e.repeat) return;
        const card = e.target;
        if (card instanceof HTMLElement && card.parentElement === container && card.matches(CARD_SELECTOR)) {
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
        announce("Reorder cancelled.");
    };

    const observer = new MutationObserver(prepare);
    observer.observe(container, { childList: true });
    prepare();

    container.addEventListener("dragstart", onDragStart);
    container.addEventListener("dragover", onDragOver);
    container.addEventListener("dragleave", onDragLeave);
    container.addEventListener("drop", onDrop);
    container.addEventListener("dragend", reset);
    container.addEventListener("keydown", onKeyDown, true);
    container.addEventListener("focusout", onFocusOut);

    return () => {
        observer.disconnect();
        container.removeEventListener("dragstart", onDragStart);
        container.removeEventListener("dragover", onDragOver);
        container.removeEventListener("dragleave", onDragLeave);
        container.removeEventListener("drop", onDrop);
        container.removeEventListener("dragend", reset);
        container.removeEventListener("keydown", onKeyDown, true);
        container.removeEventListener("focusout", onFocusOut);
        release();
        reset();
    };
}
