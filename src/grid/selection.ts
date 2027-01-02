/**
 * Modo "Seleccionar": elegir varios personajes de la vista abierta para moverlos o borrarlos de una vez.
 *
 * - Se activa con el botón de la cabecera o con `S`; la pulsación larga y Espacio ya sirven para arrastrar.
 * - Mientras dura, pulsar una card la marca en lugar de arrastrarla o abrirla. Las teclas y pulsaciones se atienden en
 *   captura desde el documento, así que no llegan al arrastre, al menú ni al teclado de la cuadrícula.
 * - La selección son ids: sobrevive a la búsqueda y a los repintados, y olvida los que dejan de estar en la vista.
 *   Las categorías no se seleccionan. Al cambiar de vista se sale del modo.
 */

import { FILTERED_EVENT } from "../app/channels.js";
import { t } from "../i18n/index.js";
import { announce } from "../lib/announce.js";
import { isTypingTarget } from "../lib/keys.js";
import { isTopLevelCard, nameOf, SEARCH_HIDDEN_CLASS, topLevelCardOf, topLevelCards } from "./gridCards.js";
import "./selection.css";

const SELECTING_CLASS = "is-selecting";
const SELECTED_CLASS = "is-selected";

export interface SelectionOptions {
    /** Mover los elegidos (ids en el orden de la vista). */
    onMove: (ids: number[]) => void;
    onDelete: (ids: number[]) => void;
    /** Llevarlos juntos a otro puesto de la vista, que tiene `total` cards. */
    onPosition: (ids: number[], total: number) => void;
    onCopy: (ids: number[]) => void;
}

const isCharacter = (card: HTMLElement) => card.dataset.itemType === "character";
const isHidden = (card: HTMLElement) => card.classList.contains(SEARCH_HIDDEN_CLASS);
const idOf = (card: HTMLElement) => Number(card.dataset.itemId);

export function mountSelection(header: HTMLElement | null, container: HTMLElement, options: SelectionOptions): void {
    const pane = container.closest<HTMLElement>(".main-pane");
    if (!header || !pane) return;

    let selecting = false;
    const selected = new Set<number>();
    let anchor: number | null = null; // última card pulsada: extremo de Mayús+clic

    const button = (label: string, className: string, onClick: () => void) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = className;
        b.textContent = label;
        b.addEventListener("click", onClick);
        return b;
    };

    const toggleButton = button(t.select.start, "btn-secondary header-btn", () => { if (selecting) stop(); else start(); });
    toggleButton.setAttribute("aria-pressed", "false");
    header.appendChild(toggleButton);

    const bar = document.createElement("div");
    bar.className = "select-bar";
    bar.setAttribute("role", "toolbar");
    bar.setAttribute("aria-label", t.select.toolbar);
    const count = document.createElement("p");
    count.className = "select-count";
    const allButton = button(t.select.all, "btn-secondary", () => toggleAll());
    const moveButton = button(t.select.move, "btn-primary", () => options.onMove(selectedIds()));
    const positionButton = button(t.select.position, "btn-secondary", () => options.onPosition(selectedIds(), topLevelCards(container).length));
    const deleteButton = button(t.select.delete, "btn-danger", () => options.onDelete(selectedIds()));
    const copyButton = button(t.copy.button, "btn-secondary", () => options.onCopy(selectedIds()));
    const doneButton = button(t.select.done, "btn-secondary", () => stop());
    bar.append(count, allButton, moveButton, positionButton, copyButton, deleteButton, doneButton);

    const characterCards = () => topLevelCards(container).filter(isCharacter);
    const selectedIds = () => characterCards().map(idOf).filter(id => selected.has(id));

    function paintCard(card: HTMLElement) {
        const on = selecting && selected.has(idOf(card));
        if (card.classList.contains(SELECTED_CLASS) === on) return;
        card.classList.toggle(SELECTED_CLASS, on);
        // Una card es un "listitem", que no admite aria-selected.
        if (on) card.setAttribute("aria-description", t.select.selected); else card.removeAttribute("aria-description");
    }

    /** Pone las cards y la barra al día con la selección. */
    function sync() {
        const cards = characterCards();
        toggleButton.disabled = cards.length === 0;
        if (!selecting) return;
        if (cards.length === 0) { stop(); return; }

        const present = new Set(cards.map(idOf));
        for (const id of selected) if (!present.has(id)) selected.delete(id);
        cards.forEach(paintCard);

        const visible = cards.filter(c => !isHidden(c));
        const hidden = cards.filter(c => isHidden(c) && selected.has(idOf(c))).length;
        count.textContent = t.select.count(selected.size, hidden);
        allButton.textContent = allSelected(visible) ? t.select.none : t.select.all;
        allButton.disabled = visible.length === 0 && selected.size === 0;
        // Un botón que se desactiva pierde el foco: se queda en la barra.
        if (selected.size === 0 && ([moveButton, positionButton, copyButton, deleteButton].includes(document.activeElement as HTMLButtonElement))) doneButton.focus();
        moveButton.disabled = positionButton.disabled = copyButton.disabled = deleteButton.disabled = selected.size === 0;
    }

    /** Con todo lo visible ya elegido (o sin nada visible), el botón pasa a vaciar la selección. */
    const allSelected = (visible: HTMLElement[]) => selected.size > 0 && visible.every(c => selected.has(idOf(c)));

    function toggleAll() {
        const visible = characterCards().filter(c => !isHidden(c));
        if (allSelected(visible)) selected.clear();
        else for (const card of visible) selected.add(idOf(card));
        anchor = null;
        sync();
        announce(count.textContent ?? "");
    }

    function toggle(card: HTMLElement, range: boolean) {
        if (!isCharacter(card)) return;
        const id = idOf(card);
        const visible = characterCards().filter(c => !isHidden(c));
        const from = range ? visible.findIndex(c => idOf(c) === anchor) : -1;
        if (from === -1) {
            if (!selected.delete(id)) selected.add(id);
        } else {
            const to = visible.indexOf(card);
            for (const c of visible.slice(Math.min(from, to), Math.max(from, to) + 1)) selected.add(idOf(c));
        }
        anchor = id;
        sync();
        announce(t.select.toggled(nameOf(card), selected.has(id), selected.size));
    }

    function start() {
        if (selecting || toggleButton.disabled) return;
        selecting = true;
        container.classList.add(SELECTING_CLASS);
        toggleButton.setAttribute("aria-pressed", "true");
        pane!.appendChild(bar);
        document.addEventListener("keydown", onKeyDown, true);
        document.addEventListener("pointerdown", onPointerDown, true);
        document.addEventListener("click", onClick, true);
        document.addEventListener("contextmenu", onContextMenu, true);
        sync();
        announce(t.select.started);
    }

    function stop() {
        if (!selecting) return;
        const hadFocus = bar.contains(document.activeElement);
        selecting = false;
        selected.clear();
        anchor = null;
        characterCards().forEach(paintCard);
        container.classList.remove(SELECTING_CLASS);
        toggleButton.setAttribute("aria-pressed", "false");
        bar.remove();
        document.removeEventListener("keydown", onKeyDown, true);
        document.removeEventListener("pointerdown", onPointerDown, true);
        document.removeEventListener("click", onClick, true);
        document.removeEventListener("contextmenu", onContextMenu, true);
        if (hadFocus) toggleButton.focus();
        announce(t.select.ended);
    }

    // ---- eventos, solo con el modo activo
    const onPointerDown = (e: PointerEvent) => {
        if (topLevelCardOf(container, e.target)) e.stopPropagation(); // no empieza un arrastre
    };

    const onClick = (e: MouseEvent) => {
        const card = topLevelCardOf(container, e.target);
        if (!card) return;
        e.preventDefault();
        e.stopPropagation(); // ni abre la categoría ni pulsa los botones de la card
        toggle(card, e.shiftKey);
    };

    // La pulsación larga sobre la imagen abriría el menú del navegador; con el ratón se deja.
    const onContextMenu = (e: MouseEvent) => {
        if ((e as PointerEvent).pointerType === "touch" && topLevelCardOf(container, e.target)) e.preventDefault();
    };

    const onKeyDown = (e: KeyboardEvent) => {
        if (e.altKey || isTypingTarget(e.target) || document.querySelector("dialog[open]")) return;
        const take = () => { e.preventDefault(); e.stopPropagation(); };
        if (e.ctrlKey || e.metaKey) {
            if (e.key.toLowerCase() !== "a" || e.shiftKey) return;
            take();
            if (!allSelected(characterCards().filter(c => !isHidden(c)))) toggleAll();
            return;
        }
        if (e.key === "Escape") { take(); stop(); return; }

        const card = e.target;
        if (!isTopLevelCard(container, card)) return;
        switch (e.key) {
            case " ":
            case "Enter":
                take();
                if (!e.repeat) toggle(card, e.shiftKey);
                break;
            case "Delete":
            case "Backspace":
                take();
                if (!e.repeat && selected.size > 0) options.onDelete(selectedIds());
                break;
            case "m":
            case "M":
                take();
                if (selected.size > 0) options.onMove(selectedIds());
                break;
            case ".":
            case "ContextMenu":
                take(); // el menú de mover es de una sola card
                break;
        }
    };

    document.addEventListener("keydown", (e) => {
        if (selecting || e.defaultPrevented || e.key.toLowerCase() !== "s" || e.repeat) return;
        if (e.ctrlKey || e.metaKey || e.altKey || isTypingTarget(e.target) || document.querySelector("dialog[open]")) return;
        e.preventDefault();
        start();
    });

    new MutationObserver(sync).observe(container, { childList: true });
    container.addEventListener(FILTERED_EVENT, () => { if (selecting) sync(); });
    window.addEventListener("hashchange", stop);
    sync();
}
