import { SortOptions } from "../../domain/operations.js";
import { t } from "../../i18n/index.js";
import { dialogButton, openDialog } from "../dialog/dialog.js";
import "./autoSort.css";

type Direction = "ascending" | "descending";

/** En el orden en que se ofrecen: el primero es el que sale elegido al cambiar de criterio. */
const DIRECTIONS: Record<SortOptions["by"], Direction[]> = { kakera: ["descending", "ascending"], name: ["ascending", "descending"] };
const CATEGORIES: SortOptions["categories"][] = ["keep", "mixed", "first", "last"];

/** Añade a `parent` (la cabecera) el botón "Sort by…", que pregunta cómo ordenar y llama a `onSort`. Con la vista vacía no se puede pulsar. */
export function mountAutoSortButton(parent: HTMLElement | null, container: HTMLElement, onSort: (options: SortOptions) => void): void {
    if (!parent) return;
    let last: SortOptions = { by: "kakera", descending: true, categories: "keep", inside: false }; // lo elegido la última vez

    const button = dialogButton(t.autoSort.button, 'btn-secondary header-btn', () => {
        const hasCategories = container.querySelector(':scope > [data-item-type="group"]') !== null;
        openSortDialog(last, hasCategories, (options) => {
            last = options;
            onSort(options);
        });
    });
    button.setAttribute('aria-haspopup', 'dialog');
    parent.appendChild(button);

    const update = () => { button.disabled = container.querySelector(':scope > [data-item-id]') === null; };
    new MutationObserver(update).observe(container, { childList: true });
    update();
}

function openSortDialog(initial: SortOptions, hasCategories: boolean, onSubmit: (options: SortOptions) => void): void {
    const copy = document.createElement('p');
    copy.className = 'app-dialog-copy';
    copy.textContent = t.autoSort.copy;

    const by = selectField(t.autoSort.byLabel);
    fill(by.select, t.autoSort.by, ["kakera", "name"], initial.by);
    const direction = selectField(t.autoSort.directionLabel);
    const fillDirections = (selected?: Direction) => {
        const key = by.select.value as SortOptions["by"];
        fill(direction.select, t.autoSort.directions[key], DIRECTIONS[key], selected);
    };
    fillDirections(initial.descending ? "descending" : "ascending");

    const categories = selectField(t.autoSort.categoriesLabel);
    fill(categories.select, t.autoSort.categories, CATEGORIES, initial.categories);
    const hint = document.createElement('p');
    hint.className = 'auto-sort-hint';
    hint.textContent = t.autoSort.categoriesHint;
    const inside = document.createElement('label');
    inside.className = 'auto-sort-check';
    const insideBox = document.createElement('input');
    insideBox.type = 'checkbox';
    insideBox.checked = initial.inside;
    inside.append(insideBox, t.autoSort.inside);

    const updateHint = () => { hint.hidden = by.select.value !== "kakera" || categories.select.value === "keep"; };
    by.select.addEventListener('change', () => { fillDirections(); updateHint(); });
    categories.select.addEventListener('change', updateHint);
    updateHint();

    const submit = dialogButton(t.autoSort.submit, 'btn-primary');
    submit.type = 'submit';
    const form = document.createElement('form');
    form.className = 'auto-sort';
    form.append(by.field, direction.field, ...(hasCategories ? [categories.field, hint, inside] : []), submit);

    const dialog = openDialog(t.autoSort.title, copy, form);
    by.select.focus();
    form.addEventListener('submit', (e) => {
        e.preventDefault();
        dialog.close();
        onSubmit({
            by: by.select.value as SortOptions["by"],
            descending: direction.select.value === "descending",
            categories: categories.select.value as SortOptions["categories"],
            inside: insideBox.checked,
        });
    });
}

function selectField(label: string): { field: HTMLLabelElement; select: HTMLSelectElement } {
    const field = document.createElement('label');
    field.className = 'auto-sort-field';
    const select = document.createElement('select');
    field.append(label, select);
    return { field, select };
}

/** Pone las opciones de `keys`, en ese orden, y elige `selected` (o la primera). */
function fill<K extends string>(select: HTMLSelectElement, labels: Record<K, string>, keys: readonly K[], selected: K = keys[0]): void {
    select.replaceChildren(...keys.map(key => new Option(labels[key], key, false, key === selected)));
}
