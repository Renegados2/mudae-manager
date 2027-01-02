import { t } from "../../i18n/index.js";
import { dialogButton, openDialog } from "../dialog/dialog.js";
import "./noteDialog.css";

/** Escribe la nota de un personaje. Vacía, la quita. Si `onSave` falla, sigue abierto con lo escrito. */
export function openNoteDialog(name: string, current: string, onSave: (note: string) => Promise<void>): void {
    const input = document.createElement('textarea');
    input.className = 'note-field';
    input.rows = 5;
    input.maxLength = 500;
    input.value = current;
    input.setAttribute('aria-label', t.note.title(name));

    const hint = document.createElement('p');
    hint.className = 'note-hint';
    hint.textContent = t.note.hint;

    const error = document.createElement('p');
    error.className = 'app-dialog-error';
    error.setAttribute('role', 'alert');
    error.textContent = t.note.saveFailed;
    error.hidden = true;

    const save = dialogButton(t.note.save, 'btn-primary');
    save.type = 'submit';
    const actions = document.createElement('div');
    actions.className = 'app-dialog-actions';
    actions.append(save);

    const form = document.createElement('form');
    form.append(input, hint, error, actions);
    // Enter hace un salto de línea; Ctrl+Enter (o Cmd+Enter) guarda.
    input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
            e.preventDefault();
            form.requestSubmit();
        }
    });
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        save.disabled = true;
        error.hidden = true;
        try {
            await onSave(input.value.trim());
            dialog.close();
        } catch (err) {
            console.error("noteDialog: no se pudo guardar:", err);
            save.disabled = false;
            error.hidden = false;
        }
    });

    const dialog = openDialog(t.note.title(name), form);
    input.focus();
    input.setSelectionRange(input.value.length, input.value.length);
}
