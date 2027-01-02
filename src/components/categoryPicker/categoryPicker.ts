import { matchesQuery } from "../../domain/search.js";
import { t } from "../../i18n/index.js";
import "./categoryPicker.css";

export interface PickerOption {
    /** Id de la categoría, o null para "el dashboard global". */
    id: number | null;
    label: string;
    /** Opción de crear una categoría: con este nombre, o preguntándolo si está vacío. */
    create?: string;
}

export interface PickerConfig<T> {
    title: string;
    placeholder: string;
    /** Clase propia del diálogo. */
    className?: string;
    /** Si es una promesa, el diálogo se abre ya (para no perder lo que se teclee) y se rellena cuando llegue. */
    options: T[] | Promise<T[]>;
    search: (options: T[], query: string) => T[];
    /** Cuántos se pintan como mucho. */
    limit?: number;
    paint: (row: HTMLElement, option: T) => void;
    /** Texto bajo la lista, según cuántos se han encontrado. Vacío = nada. */
    message: (query: string, found: number) => string;
    /** Con el dedo, no abrir el teclado hasta que se toque el filtro: para listas que casi siempre caben. */
    keyboardOnDemand?: boolean;
}

/**
 * Selector filtrable (combobox + listbox) en un <dialog>. ↑/↓ cambian la opción activa, Enter la elige,
 * Esc cancela y escribir filtra. Devuelve la opción elegida o null si se cancela; el foco vuelve a donde estaba.
 */
export function openPicker<T>(config: PickerConfig<T>): Promise<T | null> {
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;

    return new Promise((resolve, reject) => {
        let chosen: T | null = null;
        let active = 0;
        let options: T[] | null = null;
        let shown: T[] = [];

        const dialog = document.createElement('dialog');
        dialog.className = 'picker-dialog';
        if (config.className) dialog.classList.add(config.className);
        dialog.setAttribute('aria-label', config.title);

        const heading = document.createElement('h2');
        heading.className = 'picker-title';
        heading.textContent = config.title;

        const input = document.createElement('input');
        input.className = 'picker-input';
        input.type = 'text';
        input.placeholder = config.placeholder;
        input.autocomplete = 'off';
        input.spellcheck = false;
        input.enterKeyHint = 'go';
        input.setAttribute('role', 'combobox');
        input.setAttribute('aria-expanded', 'true');
        input.setAttribute('aria-controls', 'picker-list');
        input.setAttribute('aria-label', config.title);

        const list = document.createElement('ul');
        list.id = 'picker-list';
        list.className = 'picker-list';
        list.setAttribute('role', 'listbox');

        const message = document.createElement('p');
        message.className = 'picker-empty';
        message.setAttribute('role', 'status');

        dialog.append(heading, input, list, message);

        function pick(option: T) {
            chosen = option;
            dialog.close();
        }

        function setActive(index: number) {
            active = index;
            Array.from(list.children).forEach((row, i) => {
                row.classList.toggle('is-active', i === active);
                row.setAttribute('aria-selected', String(i === active));
            });
            if (shown.length > 0) input.setAttribute('aria-activedescendant', `picker-option-${active}`);
            else input.removeAttribute('aria-activedescendant');
            list.children[active]?.scrollIntoView?.({ block: 'nearest' });
        }

        function filter() {
            if (!options) return;
            const found = config.search(options, input.value);
            shown = found.slice(0, config.limit);
            list.replaceChildren(...shown.map((option, i) => {
                const li = document.createElement('li');
                li.id = `picker-option-${i}`;
                li.className = 'picker-option';
                li.setAttribute('role', 'option');
                config.paint(li, option);
                li.addEventListener('click', () => pick(option));
                return li;
            }));
            message.textContent = config.message(input.value, found.length);
            message.hidden = message.textContent === '';
            setActive(0);
        }

        input.addEventListener('input', filter);
        input.addEventListener('keydown', (e) => {
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                e.preventDefault();
                if (shown.length === 0) return;
                setActive((active + (e.key === 'ArrowDown' ? 1 : -1) + shown.length) % shown.length);
            } else if (e.key === 'Enter' && !e.isComposing) {
                e.preventDefault();
                if (shown[active]) pick(shown[active]);
            }
        });

        // mousedown y no click: seleccionar texto y soltar fuera no debe cerrarlo.
        dialog.addEventListener('mousedown', (e) => { if (e.target === dialog) dialog.close(); });
        dialog.addEventListener('close', () => {
            dialog.remove();
            previousFocus?.focus();
            resolve(chosen);
        });

        message.hidden = true;
        document.body.appendChild(dialog);
        dialog.showModal();
        if (config.keyboardOnDemand && window.matchMedia?.('(pointer: coarse)').matches) {
            heading.tabIndex = -1;
            heading.focus();
        } else {
            input.focus();
        }

        if (Array.isArray(config.options)) {
            options = config.options;
            filter();
        } else {
            config.options.then(loaded => {
                options = loaded;
                filter();
            }).catch(err => {
                reject(err);
                dialog.close();
            });
        }
    });
}

/** Pregunta a qué categoría llevar un personaje. La última opción crea una, con el nombre escrito si no existe. */
export function openCategoryPicker(title: string, options: PickerOption[]): Promise<PickerOption | null> {
    return openPicker({
        title,
        placeholder: t.picker.filter,
        options,
        keyboardOnDemand: true,
        search: (all, query) => {
            const found = all.filter(o => matchesQuery(query, o.label));
            const name = query.trim().slice(0, 60);
            if (!name) found.push({ id: null, label: t.picker.newCategory, create: '' });
            else if (!all.some(o => o.label.toLowerCase() === name.toLowerCase())) {
                found.push({ id: null, label: t.picker.createNamed(name), create: name });
            }
            return found;
        },
        paint: (row, option) => { row.textContent = option.id === null ? option.label : `# ${option.label}`; },
        message: () => '',
    });
}
