/**
 * Navegación por teclado de la cuadrícula de cards.
 *
 * - La cuadrícula es una sola parada de tabulador (roving tabindex): Tab entra y sale, las flechas se mueven dentro.
 * - ← → ↑ ↓ Home End mueven el foco; `Supr` borra (con confirmación); `M` pide una categoría de destino;
 *   `Esc` vuelve atrás (en un canal). Enter sobre una categoría la abre (lo gestiona la propia card).
 * - Reordenar con el teclado (Espacio) vive en `dragSort.ts`, que comparte la cola de guardado con el ratón.
 */

import { announce } from "./announce.js";
import { FILTERED_EVENT } from "./channels.js";
import { CARD_SELECTOR, GRABBED_CLASS, rowNeighbor, topLevelCardOf, topLevelCards, visibleCards } from "./gridCards.js";
import { addStyle } from "./styleImport.js";

export interface GridKeyboardOptions {
    /** Nombre accesible de la lista. */
    label?: string;
    /** `M` sobre un personaje. */
    onMoveToCategory?: (card: HTMLElement) => void;
    /** `Esc` sobre una card (se usa dentro de un canal para volver al dashboard). */
    onBack?: () => void;
}

export function enableGridKeyboard(container: HTMLElement, options: GridKeyboardOptions = {}): () => void {
    addStyle("gridKeyboard", "./styles/keyboard.css");

    container.setAttribute("role", "list");
    if (options.label) container.setAttribute("aria-label", options.label);

    let current: HTMLElement | null = null; // la card que tiene tabindex="0"

    function syncTabStops() {
        const visible = visibleCards(container);
        if (!current || !visible.includes(current)) current = visible[0] ?? null;
        for (const card of topLevelCards(container)) {
            card.setAttribute("role", "listitem");
            card.tabIndex = card === current ? 0 : -1;
        }
    }

    function focusCard(card: HTMLElement) {
        current = card;
        syncTabStops();
        card.focus();
    }

    const cardOfEvent = (e: Event): HTMLElement | null => {
        const t = e.target;
        return t instanceof HTMLElement && t.parentElement === container && t.matches(CARD_SELECTOR) ? t : null;
    };

    function deleteCard(card: HTMLElement) {
        const name = card.dataset.itemName ?? "this item";
        const isGroup = card.dataset.itemType === "group";
        const hasCharacters = isGroup && (card.dataset.search ?? "").includes("\n");

        // Una categoría con personajes ya pregunta por su cuenta al pulsar su botón.
        if (!(isGroup && hasCharacters) && !confirm(`Delete "${name}"?`)) return;

        const visible = visibleCards(container);
        const index = visible.indexOf(card);
        card.querySelector<HTMLButtonElement>(".delButton")?.click();

        // Los personajes desaparecen al momento: el foco pasa al vecino. Las categorías se repintan
        // después y el foco se recupera con captureGridFocus.
        if (!card.isConnected) {
            announce(`Deleted ${name}.`);
            const next = visible[index + 1] ?? visible[index - 1];
            if (next && next.isConnected) focusCard(next);
        }
    }

    const onKeyDown = (e: KeyboardEvent) => {
        if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
        const card = cardOfEvent(e);
        if (!card || card.classList.contains(GRABBED_CLASS)) return;

        const visible = visibleCards(container);
        const i = visible.indexOf(card);
        let target: HTMLElement | null | undefined;

        switch (e.key) {
            case "ArrowRight": target = visible[i + 1]; break;
            case "ArrowLeft": target = visible[i - 1]; break;
            case "ArrowDown": target = rowNeighbor(container, card, "down"); break;
            case "ArrowUp": target = rowNeighbor(container, card, "up"); break;
            case "Home": target = visible[0]; break;
            case "End": target = visible[visible.length - 1]; break;
            case "Delete":
            case "Backspace":
                e.preventDefault();
                deleteCard(card);
                return;
            case "m":
            case "M":
                if (options.onMoveToCategory && card.dataset.itemType === "character") {
                    e.preventDefault();
                    options.onMoveToCategory(card);
                }
                return;
            case "Escape":
                if (options.onBack) {
                    e.preventDefault();
                    options.onBack();
                }
                return;
            default:
                return;
        }

        e.preventDefault();
        if (target && target !== card) focusCard(target);
    };

    const onFocusIn = (e: FocusEvent) => {
        const card = topLevelCardOf(container, e.target);
        if (card && card !== current) {
            current = card;
            syncTabStops();
        }
    };

    const observer = new MutationObserver(syncTabStops);
    observer.observe(container, { childList: true });
    container.addEventListener("keydown", onKeyDown);
    container.addEventListener("focusin", onFocusIn);
    container.addEventListener(FILTERED_EVENT, syncTabStops);
    syncTabStops();

    return () => {
        observer.disconnect();
        container.removeEventListener("keydown", onKeyDown);
        container.removeEventListener("focusin", onFocusIn);
        container.removeEventListener(FILTERED_EVENT, syncTabStops);
    };
}

/**
 * Llamar justo antes de repintar el contenedor: si el foco estaba en una card, devuelve una función que lo
 * recupera cuando ya está repintado. `target`: "same" (la misma card, o la que ocupe su sitio si ya no está),
 * "first" (la primera) o el id de la card a enfocar. Si el foco no estaba en la cuadrícula, no hace nada.
 */
export function captureGridFocus(container: HTMLElement): (target?: "same" | "first" | number) => void {
    const active = document.activeElement;
    const card = active && container.contains(active) ? topLevelCardOf(container, active) : null;
    if (!card) return () => {};

    const id = card.dataset.itemId;
    const index = visibleCards(container).indexOf(card);

    return (target = "same") => {
        // Tras los observadores pendientes (el filtro de búsqueda y los tabindex se reaplican en microtareas).
        queueMicrotask(() => {
            const cards = visibleCards(container);
            if (cards.length === 0) return;

            let next: HTMLElement | undefined;
            if (target === "first") next = cards[0];
            else if (typeof target === "number") next = cards.find(c => c.dataset.itemId === String(target)) ?? cards[0];
            else next = cards.find(c => c.dataset.itemId === id) ?? cards[Math.min(Math.max(index, 0), cards.length - 1)];
            next.focus();
        });
    };
}
