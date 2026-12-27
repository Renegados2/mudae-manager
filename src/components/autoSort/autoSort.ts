import { SortKey } from "../../domain/operations.js";
import { t } from "../../i18n/index.js";
import { dialogButton, openDialog } from "../dialog/dialog.js";

const KEYS: readonly SortKey[] = ["kakera", "name"];

/** Añade a `parent` (la cabecera) el botón "Sort by…", que pregunta el criterio y llama a `onSort`. Sin personajes a la vista no se puede pulsar. */
export function mountAutoSortButton(parent: HTMLElement | null, container: HTMLElement, onSort: (by: SortKey) => void): void {
    if (!parent) return;

    const button = dialogButton(t.autoSort.button, 'btn-secondary header-btn', () => {
        const copy = document.createElement('p');
        copy.className = 'app-dialog-copy';
        copy.textContent = t.autoSort.copy;
        const actions = document.createElement('div');
        actions.className = 'app-dialog-actions';
        actions.append(...KEYS.map(by => dialogButton(t.autoSort.options[by], 'btn-primary', () => {
            dialog.close();
            onSort(by);
        })));
        const dialog = openDialog(t.autoSort.title, copy, actions);
        actions.querySelector('button')?.focus();
    });
    button.setAttribute('aria-haspopup', 'dialog');
    parent.appendChild(button);

    const update = () => { button.disabled = container.querySelector(':scope > [data-item-type="character"]') === null; };
    new MutationObserver(update).observe(container, { childList: true });
    update();
}
