import { GRABBED_CLASS, isTopLevelCard, nameOf, topLevelCardOf, topLevelCards } from "../../grid/gridCards.js";
import { t } from "../../i18n/index.js";
import "./cardMenu.css";

/** Mueve `card` a `position` (1..`total`, contando toda la colección aunque la búsqueda esté filtrando). */
export type MoveHandler = (card: HTMLElement, position: number, total: number) => Promise<void> | void;

/** Cambia el nombre de una categoría. Si falla (p. ej. el nombre ya existe), el menú se queda abierto y lo dice. */
export type RenameHandler = (card: HTMLElement, name: string) => Promise<void>;

/** Valida lo escrito en "Move to position…": un entero entre 1 y `max`, o null. */
export function parsePosition(value: string, max: number): number | null {
    const text = value.trim();
    if (!/^\d+$/.test(text)) return null;
    const n = Number(text);
    return n >= 1 && n <= max ? n : null;
}

/**
 * Menú de cada card de primer nivel: Move to top, Move to position…, Move to bottom, Move to category…
 * (en un personaje), Rename… (en una categoría) y Delete.
 * Se abre con el botón ⋯ de la card (visible con hover o foco; en táctil siempre) o con `.` / la tecla de menú
 * cuando la card tiene el foco. La posición es la real en la colección (incluye las cards ocultas por la búsqueda).
 */
export function enableCardMenu(
    container: HTMLElement, onMove: MoveHandler, onMoveToCategory: (card: HTMLElement) => void, onRename: RenameHandler
): () => void {

    let menu: HTMLElement | null = null;
    let menuCard: HTMLElement | null = null;

    const positionOf = (card: HTMLElement) => {
        const all = topLevelCards(container);
        return { position: all.indexOf(card) + 1, total: all.length };
    };

    // ---- botón ⋯ en cada card
    // Solo las cards añadidas (moverlas en el DOM no las cambia): con miles de cards no se recorren todas.
    const addButton = (card: Node) => {
        if (!isTopLevelCard(container, card)) return;
        const shell = card.firstElementChild;
        if (!(shell instanceof HTMLElement) || shell.querySelector(':scope > .card-menu-btn')) return;
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'card-menu-btn';
        button.tabIndex = -1; // con teclado se abre con `.` desde la card (la cuadrícula es una sola parada de Tab)
        button.textContent = '⋯';
        button.title = t.move.button;
        button.setAttribute('aria-haspopup', 'menu');
        button.setAttribute('aria-label', t.move.label(nameOf(card)));
        shell.appendChild(button);
    };

    // ---- menú
    function close(returnFocus: boolean) {
        if (!menu) return;
        menu.remove();
        menu = null;
        document.removeEventListener('pointerdown', onOutside, true);
        window.removeEventListener('scroll', onScroll);
        const card = menuCard;
        menuCard = null;
        if (returnFocus && card?.isConnected) card.focus({ preventScroll: true });
    }

    const onOutside = (e: Event) => {
        if (!menu || !(e.target instanceof Element) || menu.contains(e.target)) return;
        // Sobre su propio botón ⋯ lo cierra el click, que si no lo volvería a abrir.
        if (e.target.closest('.card-menu-btn') && menuCard?.contains(e.target)) return;
        close(false);
    };

    // El menú está fijo en la pantalla: al desplazar la página se quedaría sobre otra card. Con el campo de posición se
    // queda, porque el teclado del móvil también desplaza la página.
    // El aviso de un desplazamiento anterior puede llegar con el menú ya abierto: solo cuenta lo que se mueva desde entonces.
    let openedAt = 0;
    const onScroll = () => {
        if (menu?.getAttribute('role') === 'menu' && Math.abs(window.scrollY - openedAt) > 8) close(true);
    };

    function place(el: HTMLElement, card: HTMLElement) {
        const r = card.getBoundingClientRect();
        el.style.left = `${Math.max(8, Math.min(r.left + 8, window.innerWidth - 248))}px`;
        el.style.top = `${Math.max(8, Math.min(r.top + 44, window.innerHeight - el.offsetHeight - 8))}px`;
    }

    async function move(card: HTMLElement, position: number) {
        const { total } = positionOf(card);
        close(true);
        await onMove(card, position, total);
    }

    function open(card: HTMLElement) {
        close(false);
        const { position, total } = positionOf(card);
        menuCard = card;

        const el = document.createElement('div');
        el.className = 'card-menu';
        el.setAttribute('role', 'menu');
        el.setAttribute('aria-label', t.move.menuLabel(nameOf(card), position, total));

        const item = (label: string, disabled: boolean, action: () => void) => {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'card-menu-item';
            b.setAttribute('role', 'menuitem');
            b.textContent = label;
            b.disabled = disabled;
            b.addEventListener('click', action);
            return b;
        };
        el.append(
            item(t.move.top, position <= 1, () => { void move(card, 1); }),
            item(t.move.toPosition, total <= 1, () => askPosition(el, card)),
            item(t.move.bottom, position >= total, () => { void move(card, total); }),
        );
        if (card.dataset.itemType === 'character') {
            el.append(item(t.move.category, false, () => { close(true); onMoveToCategory(card); }));
        } else {
            el.append(item(t.category.rename, false, () => askName(el, card)));
        }
        // El botón de la card ya sabe qué borrar; en táctil no se ve, pero se puede pulsar desde aquí.
        const remove = item(t.card.delete, false, () => { close(true); card.querySelector<HTMLButtonElement>('.delButton')?.click(); });
        remove.classList.add('is-danger');
        el.append(remove);

        el.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(true); return; }
            if (e.key === 'Tab') { close(true); e.preventDefault(); return; }
            if (el.getAttribute('role') !== 'menu') return;
            const items = Array.from(el.querySelectorAll<HTMLButtonElement>('.card-menu-item:not(:disabled)'));
            const i = items.indexOf(document.activeElement as HTMLButtonElement);
            let next: HTMLButtonElement | undefined;
            if (e.key === 'ArrowDown') next = items[(i + 1) % items.length];
            else if (e.key === 'ArrowUp') next = items[(i - 1 + items.length) % items.length];
            else if (e.key === 'Home') next = items[0];
            else if (e.key === 'End') next = items[items.length - 1];
            if (next) { e.preventDefault(); next.focus(); }
        });

        document.body.appendChild(el);
        place(el, card);
        menu = el;
        openedAt = window.scrollY;
        document.addEventListener('pointerdown', onOutside, true);
        window.addEventListener('scroll', onScroll, { passive: true });
        el.querySelector<HTMLButtonElement>('.card-menu-item:not(:disabled)')?.focus();
    }

    /** "Move to position…". */
    function askPosition(el: HTMLElement, card: HTMLElement) {
        const { position, total } = positionOf(card);
        const input = document.createElement('input');
        input.type = 'number';
        input.min = '1';
        input.max = String(total);
        input.step = '1';
        input.inputMode = 'numeric';
        input.value = String(position);
        ask(el, input, t.move.positionDialog(nameOf(card)), t.move.positionField(total), t.move.submit, () => {
            const target = parsePosition(input.value, total);
            if (target === null) return t.move.invalidPosition(total);
            void move(card, target);
            return '';
        });
    }

    /** "Rename…", en una categoría. */
    function askName(el: HTMLElement, card: HTMLElement) {
        const input = document.createElement('input');
        input.type = 'text';
        input.maxLength = 60;
        input.autocomplete = 'off';
        input.enterKeyHint = 'done';
        input.value = nameOf(card);
        ask(el, input, t.category.renameDialog(nameOf(card)), t.category.name, t.category.renameSubmit, async () => {
            const name = input.value.trim();
            if (!name) return t.category.nameRequired;
            try {
                await onRename(card, name);
            } catch (err) {
                console.error("cardMenu: no se pudo renombrar la categoría:", err);
                return t.category.renameFailed;
            }
            if (menu === el) close(true); // antes del repintado, que le conserva el foco a la card
            return '';
        });
    }

    /** El menú pasa a ser un campo; Enter confirma. `onSubmit` devuelve el error que hay que enseñar, o vacío si ha ido bien. */
    function ask(
        el: HTMLElement, input: HTMLInputElement, title: string, field: string, submitLabel: string, onSubmit: () => string | Promise<string>
    ) {
        el.setAttribute('role', 'dialog');
        el.setAttribute('aria-label', title);

        const form = document.createElement('form');
        form.className = 'card-menu-form';
        form.noValidate = true; // la validación y su mensaje son nuestros

        const label = document.createElement('label');
        label.className = 'card-menu-label';
        label.textContent = field;
        input.className = 'card-menu-input';
        const error = document.createElement('p');
        error.className = 'card-menu-error';
        error.id = 'card-menu-error';
        error.setAttribute('aria-live', 'polite');
        input.setAttribute('aria-describedby', error.id);
        label.appendChild(input);

        const submit = document.createElement('button');
        submit.type = 'submit';
        submit.className = 'card-menu-submit';
        submit.textContent = submitLabel;

        form.append(label, error, submit);
        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            const problem = await onSubmit();
            if (!problem) return;
            input.setAttribute('aria-invalid', 'true');
            error.textContent = problem;
            input.focus();
        });
        input.addEventListener('input', () => {
            input.removeAttribute('aria-invalid');
            error.textContent = '';
        });

        el.replaceChildren(form);
        input.focus();
        input.select();
    }

    // ---- eventos
    const onClick = (e: MouseEvent) => {
        const button = e.target instanceof Element ? e.target.closest<HTMLButtonElement>('.card-menu-btn') : null;
        if (!button) return;
        e.preventDefault();
        e.stopPropagation(); // que no llegue a la card (en una categoría abriría el canal)
        const card = topLevelCardOf(container, button);
        if (!card) return;
        if (card === menuCard) close(true); else open(card);
    };

    const onKeyDown = (e: KeyboardEvent) => {
        if (e.ctrlKey || e.metaKey || e.altKey || (e.key !== '.' && e.key !== 'ContextMenu')) return;
        const card = e.target;
        if (!isTopLevelCard(container, card) || card.classList.contains(GRABBED_CLASS)) return;
        e.preventDefault();
        open(card);
    };

    // La tecla de menú lanza también un `contextmenu` (sobre la card o, ya abierto, sobre el menú): con nuestro menú
    // abierto no debe salir el del navegador. Con el menú cerrado no se toca nada.
    const onContextMenu = (e: MouseEvent) => {
        if (menu && e.target instanceof Node && (menu.contains(e.target) || menuCard?.contains(e.target))) e.preventDefault();
    };

    const observer = new MutationObserver((records) => {
        for (const record of records) record.addedNodes.forEach(addButton);
    });
    observer.observe(container, { childList: true });
    topLevelCards(container).forEach(addButton);
    // En captura: la card de categoría abre el canal con su propio click, que va antes que el del contenedor.
    container.addEventListener('click', onClick, true);
    container.addEventListener('keydown', onKeyDown);
    document.addEventListener('contextmenu', onContextMenu);

    return () => {
        close(false);
        observer.disconnect();
        container.removeEventListener('click', onClick, true);
        container.removeEventListener('keydown', onKeyDown);
        document.removeEventListener('contextmenu', onContextMenu);
    };
}
