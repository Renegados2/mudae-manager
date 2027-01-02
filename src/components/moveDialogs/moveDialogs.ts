import DashboardItem from "../../domain/dashboardItem.js";
import Group from "../../domain/group.js";
import { KakeraRange, kakeraMatches } from "../../domain/operations.js";
import { t } from "../../i18n/index.js";
import { dialogButton, openDialog } from "../dialog/dialog.js";
import { parsePosition } from "../cardMenu/cardMenu.js";
import "../renameDialog/renameDialog.css";
import "./moveDialogs.css";

function numberField(label: string, min: number): { field: HTMLLabelElement; input: HTMLInputElement } {
    const input = document.createElement("input");
    input.type = "number";
    input.min = String(min);
    input.step = "1";
    input.inputMode = "numeric";
    const field = document.createElement("label");
    field.className = "rename-field";
    field.append(label, input);
    return { field, input };
}

function submitRow(...buttons: HTMLButtonElement[]): HTMLDivElement {
    const actions = document.createElement("div");
    actions.className = "app-dialog-actions";
    actions.append(...buttons);
    return actions;
}

/** Pregunta a qué puesto llevar `count` cards seleccionadas, de las `total` de la vista. */
export function openPositionDialog(count: number, total: number, onMove: (position: number) => void): void {
    const max = total - count + 1; // detrás ya no cabrían todas
    const { field, input } = numberField(t.move.positionField(max), 1);
    input.max = String(max);

    const error = document.createElement("p");
    error.className = "app-dialog-error";
    error.setAttribute("role", "alert");
    error.hidden = true;
    input.addEventListener("input", () => { error.hidden = true; });

    const move = (position: number) => {
        dialog.close();
        onMove(position);
    };
    const submit = dialogButton(t.move.submit, "btn-primary");
    submit.type = "submit";
    const top = dialogButton(t.positionDialog.top, "btn-secondary", () => move(1));

    const form = document.createElement("form");
    form.noValidate = true; // la validación y su mensaje son nuestros
    form.append(field, error, submitRow(submit, top));
    form.addEventListener("submit", (e) => {
        e.preventDefault();
        const position = parsePosition(input.value, max);
        if (position !== null) {
            move(position);
            return;
        }
        error.textContent = t.move.invalidPosition(max);
        error.hidden = false;
        input.focus();
    });

    const dialog = openDialog(t.positionDialog.title(count), form);
    input.focus();
}

/** Pregunta el rango de kakera con el que llenar la categoría, y dice cuántos entrarían. */
export function openFillDialog(items: readonly DashboardItem[], group: Group, onFill: (range: KakeraRange) => void): void {
    const min = numberField(t.fill.min, 0);
    const max = numberField(t.fill.max, 0);

    const others = document.createElement("input");
    others.type = "checkbox";
    const check = document.createElement("label");
    check.className = "fill-check";
    check.append(others, t.fill.fromCategories);

    const count = document.createElement("p");
    count.className = "app-dialog-copy fill-count";
    count.setAttribute("role", "status");

    const submit = dialogButton(t.fill.submit, "btn-primary");
    submit.type = "submit";

    const range = (): KakeraRange | null => min.input.value === "" ? null : {
        min: Number(min.input.value),
        max: max.input.value === "" ? undefined : Number(max.input.value),
        fromCategories: others.checked,
    };

    const form = document.createElement("form");
    form.noValidate = true;
    form.append(min.field, max.field, check, count, submitRow(submit));

    const preview = () => {
        const chosen = range();
        const found = chosen ? [...kakeraMatches(items, group.id!, chosen).values()].flat().length : 0;
        count.textContent = chosen ? t.fill.count(found) : "";
        submit.disabled = found === 0;
    };
    form.addEventListener("input", preview);
    form.addEventListener("submit", (e) => {
        e.preventDefault();
        const chosen = range();
        if (!chosen || submit.disabled) return;
        dialog.close();
        onFill(chosen);
    });

    const dialog = openDialog(t.fill.title(group.name), form);
    preview();
    min.input.focus();
}
