import Character from "../../domain/character.js";
import { ImportDiff } from "../../domain/importDiff.js";
import { t } from "../../i18n/index.js";
import { dialogButton } from "../dialog/dialog.js";
import "./importReview.css";

interface ReviewOptions {
    diff: ImportDiff;
    unrecognized: readonly string[];
    /** `remove`: los ausentes que se han marcado. */
    onSave: (remove: Character[]) => void;
    onBack: () => void;
}

/** Revisión de una importación antes de guardarla: nuevos, actualizados, ausentes (sin marcar) y líneas no reconocidas. */
export function importReview({ diff, unrecognized, onSave, onBack }: ReviewOptions): HTMLElement {
    const { added, updated, missing } = diff;
    const review = document.createElement('section');
    review.className = 'import-panel import-review';
    review.setAttribute('aria-labelledby', 'review-heading');

    const heading = document.createElement('h2');
    heading.id = 'review-heading';
    heading.tabIndex = -1; // recibe el foco al abrirse
    heading.textContent = t.review.heading;
    const copy = document.createElement('p');
    copy.className = 'panel-copy';
    copy.textContent = t.review.copy;
    review.append(heading, copy);

    const boxes: HTMLInputElement[] = [];
    const chosen = () => missing.filter((_, i) => boxes[i].checked).map(m => m.character);
    const save = dialogButton('', '', () => onSave(chosen()));

    if (missing.length > 0) {
        const all = checkbox();
        const refresh = () => {
            const count = chosen().length;
            all.checked = count === missing.length;
            all.indeterminate = count > 0 && count < missing.length;
            const changes = added.length + updated.length > 0;
            save.className = count > 0 ? 'btn-danger' : 'btn-primary';
            save.textContent = count > 0 ? t.review.saveAndRemove(count, changes) : changes ? t.review.save : t.review.keepAll;
        };
        const rows = missing.map(({ character, category }) => {
            const box = checkbox();
            box.addEventListener('change', refresh);
            boxes.push(box);
            return row(checkLabel(box, character.name), category ? `#${category}` : '', t.review.kakera(character.kakera));
        });
        all.addEventListener('change', () => {
            for (const box of boxes) box.checked = all.checked;
            refresh();
        });
        const selectAll = checkLabel(all, t.review.selectAll);
        selectAll.classList.add('review-select-all');
        review.append(section(t.review.missing(missing.length), t.review.missingCopy, rows, true, selectAll));
        refresh();
    } else {
        save.className = 'btn-primary';
        save.textContent = added.length + updated.length > 0 ? t.review.save : t.review.keepAll;
    }

    if (unrecognized.length > 0) {
        review.append(section(t.review.unrecognized(unrecognized.length), t.review.unrecognizedCopy, unrecognized.map(line => row(line)), true));
    }
    if (added.length > 0) {
        review.append(section(t.review.added(added.length), '', added.map(c => row(c.name, t.review.kakera(c.kakera)))));
    }
    if (updated.length > 0) {
        review.append(section(t.review.updated(updated.length), '', updated.map(({ before, after }) => row(
            before.name,
            before.imgUrl !== after.imgUrl ? t.review.newImage : '',
            before.kakera !== after.kakera ? t.review.kakeraChange(before.kakera, after.kakera) : '',
        ))));
    }

    const actions = document.createElement('div');
    actions.className = 'review-actions';
    actions.append(dialogButton(t.review.back, 'btn-secondary', onBack), save);
    review.append(actions);
    return review;
}

function checkbox(): HTMLInputElement {
    const box = document.createElement('input');
    box.type = 'checkbox';
    return box;
}

function checkLabel(box: HTMLInputElement, text: string): HTMLLabelElement {
    const label = document.createElement('label');
    label.append(box, text);
    return label;
}

/** Fila con el nombre a la izquierda y los detalles, si los hay, a la derecha. */
function row(name: string | HTMLElement, ...details: string[]): HTMLLIElement {
    const li = document.createElement('li');
    li.append(name, ...details.filter(d => d !== '').map(text => {
        const detail = document.createElement('span');
        detail.className = 'review-detail';
        detail.textContent = text;
        return detail;
    }));
    return li;
}

function section(title: string, copy: string, rows: HTMLLIElement[], open = false, before?: HTMLElement): HTMLDetailsElement {
    const details = document.createElement('details');
    details.className = 'review-section';
    details.open = open;
    const summary = document.createElement('summary');
    summary.textContent = title;
    details.append(summary);
    if (copy) {
        const text = document.createElement('p');
        text.textContent = copy;
        details.append(text);
    }
    if (before) details.append(before);
    const list = document.createElement('ul');
    list.append(...rows);
    details.append(list);
    return details;
}
