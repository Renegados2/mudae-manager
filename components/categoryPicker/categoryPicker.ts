import { matchesQuery } from "../../utils/search.js";
import { addStyle } from "../../utils/styleImport.js";

const stylePath = './components/categoryPicker/categoryPicker.css';
const linkId = "categoryPicker";

export interface PickerOption {
    /** Id de la categoría, o null para "el dashboard global". */
    id: number | null;
    label: string;
}

/**
 * Selector de destino filtrable (combobox + listbox) en un <dialog>. ↑/↓ cambian la opción activa, Enter la elige,
 * Esc cancela y escribir filtra. Devuelve la opción elegida o null si se cancela; el foco vuelve a donde estaba.
 */
export function openCategoryPicker(title: string, options: PickerOption[]): Promise<PickerOption | null> {
    addStyle(linkId, stylePath);
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;

    return new Promise((resolve) => {
        let chosen: PickerOption | null = null;
        let active = 0;
        let shown: PickerOption[] = options;

        const dialog = document.createElement('dialog');
        dialog.className = 'picker-dialog';
        dialog.setAttribute('aria-label', title);

        const heading = document.createElement('h2');
        heading.className = 'picker-title';
        heading.textContent = title;

        const input = document.createElement('input');
        input.className = 'picker-input';
        input.type = 'text';
        input.placeholder = 'Type to filter';
        input.autocomplete = 'off';
        input.spellcheck = false;
        input.setAttribute('role', 'combobox');
        input.setAttribute('aria-expanded', 'true');
        input.setAttribute('aria-controls', 'picker-list');
        input.setAttribute('aria-label', title);

        const list = document.createElement('ul');
        list.id = 'picker-list';
        list.className = 'picker-list';
        list.setAttribute('role', 'listbox');

        const empty = document.createElement('p');
        empty.className = 'picker-empty';
        empty.textContent = 'No matches';
        empty.hidden = true;

        dialog.append(heading, input, list, empty);

        function pick(option: PickerOption) {
            chosen = option;
            dialog.close();
        }

        function paint() {
            list.replaceChildren(...shown.map((option, i) => {
                const li = document.createElement('li');
                li.id = `picker-option-${i}`;
                li.className = 'picker-option' + (i === active ? ' is-active' : '');
                li.setAttribute('role', 'option');
                li.setAttribute('aria-selected', String(i === active));
                li.textContent = option.id === null ? option.label : `# ${option.label}`;
                li.addEventListener('click', () => pick(option));
                return li;
            }));
            empty.hidden = shown.length > 0;
            if (shown.length > 0) input.setAttribute('aria-activedescendant', `picker-option-${active}`);
            else input.removeAttribute('aria-activedescendant');
            list.querySelector('.is-active')?.scrollIntoView?.({ block: 'nearest' });
        }

        input.addEventListener('input', () => {
            shown = options.filter(o => matchesQuery(input.value, o.label));
            active = 0;
            paint();
        });
        input.addEventListener('keydown', (e) => {
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                e.preventDefault();
                if (shown.length === 0) return;
                active = (active + (e.key === 'ArrowDown' ? 1 : -1) + shown.length) % shown.length;
                paint();
            } else if (e.key === 'Enter' && !e.isComposing) {
                e.preventDefault();
                if (shown[active]) pick(shown[active]);
            }
        });

        dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });
        dialog.addEventListener('close', () => {
            dialog.remove();
            previousFocus?.focus();
            resolve(chosen);
        });

        paint();
        document.body.appendChild(dialog);
        dialog.showModal();
        input.focus();
    });
}
