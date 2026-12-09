/**
 * Drag & drop para reordenar las cards de primer nivel del dashboard.
 *
 * - `computeReorder` es lógica pura (sin DOM) para poder testearla aislada.
 * - `enableDragSort` engancha los eventos HTML5 de drag & drop al contenedor.
 *
 * Cada card de primer nivel debe tener `data-item-id` y `data-item-type` ("character" | "group").
 * Si el contenedor tiene `data-group-id`, las cards pertenecen a esa categoría.
 */

export type ReorderHandler = (id: number, newPosition: number) => Promise<void> | void;

/** Tipo MIME del arrastre de un personaje (para soltarlo en la barra lateral). El tipo del item va en el nombre
 *  porque en `dragover` solo se pueden leer los tipos, no los datos. */
export const CHARACTER_MIME = "application/x-mudae-character";

export interface DragPayload {
    id: number;
    /** Categoría de la que sale, o null si viene del dashboard global. */
    groupId: number | null;
}

const CARD_SELECTOR = "[data-item-id]";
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

    const topLevelCards = (): HTMLElement[] =>
        Array.from(container.children).filter(
            (c): c is HTMLElement => c instanceof HTMLElement && c.matches(CARD_SELECTOR)
        );

    /** Card top-level que contiene al nodo (sube desde cards anidadas, p. ej. dentro de un grupo). */
    const resolveTopLevel = (node: EventTarget | null): HTMLElement | null => {
        let el = node instanceof Element ? node.closest<HTMLElement>(CARD_SELECTOR) : null;
        while (el && el.parentElement !== container) {
            el = el.parentElement ? el.parentElement.closest<HTMLElement>(CARD_SELECTOR) : null;
        }
        return el;
    };

    const prepare = () => {
        for (const card of topLevelCards()) {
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
        const cards = topLevelCards();
        const previousOrder = cards;
        const ids = cards.map(cardId);
        const next = target
            ? computeReorder(ids, cardId(moved), cardId(target), dropPlacement(e, target))
            : null;

        reset();
        if (!next || !target) return;

        // Optimista: movemos el DOM ya y persistimos después.
        const placeAfter = dropPlacement(e, target);
        if (placeAfter) target.after(moved); else target.before(moved);

        const myVersion = ++version;
        const movedId = cardId(moved);
        const newPosition = next.indexOf(movedId) + 1;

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

    const observer = new MutationObserver(prepare);
    observer.observe(container, { childList: true });
    prepare();

    container.addEventListener("dragstart", onDragStart);
    container.addEventListener("dragover", onDragOver);
    container.addEventListener("dragleave", onDragLeave);
    container.addEventListener("drop", onDrop);
    container.addEventListener("dragend", reset);

    return () => {
        observer.disconnect();
        container.removeEventListener("dragstart", onDragStart);
        container.removeEventListener("dragover", onDragOver);
        container.removeEventListener("dragleave", onDragLeave);
        container.removeEventListener("drop", onDrop);
        container.removeEventListener("dragend", reset);
        reset();
    };
}
