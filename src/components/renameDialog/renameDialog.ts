import { t } from "../../i18n/index.js";
import { dialogButton, openDialog } from "../dialog/dialog.js";
import "./renameDialog.css";

/** Pregunta el nombre de una categoría. Si `onRename` falla (p. ej. el nombre ya existe), sigue abierto y lo dice. */
export function openRenameDialog(
    current: string, onRename: (name: string) => Promise<void>,
    texts = { title: t.category.renameTitle, submit: t.category.renameSubmit, failed: t.category.renameFailed }
): void {
    const input = document.createElement('input');
    input.type = 'text';
    input.required = true;
    input.maxLength = 60;
    input.autocomplete = 'off';
    input.enterKeyHint = 'done';
    input.value = current;
    const field = document.createElement('label');
    field.className = 'rename-field';
    field.append(t.category.name, input);

    const error = document.createElement('p');
    error.className = 'app-dialog-error';
    error.setAttribute('role', 'alert');
    error.hidden = true;
    input.addEventListener('input', () => { error.hidden = true; });

    const save = dialogButton(texts.submit, 'btn-primary');
    save.type = 'submit';
    const actions = document.createElement('div');
    actions.className = 'app-dialog-actions';
    actions.append(save);

    const form = document.createElement('form');
    form.append(field, error, actions);
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const name = input.value.trim();
        if (!name) {
            input.focus();
            return;
        }
        save.disabled = true;
        try {
            await onRename(name);
            dialog.close();
        } catch (err) {
            console.error("renameDialog: no se pudo renombrar:", err);
            save.disabled = false;
            error.textContent = texts.failed;
            error.hidden = false;
            input.focus();
            error.scrollIntoView({ block: 'nearest' }); // con el móvil en horizontal, el teclado deja muy poco a la vista
        }
    });

    const dialog = openDialog(texts.title, form);
    input.focus();
    input.select();
}
