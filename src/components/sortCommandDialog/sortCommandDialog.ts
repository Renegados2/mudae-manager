import DashboardItem from "../../domain/dashboardItem.js";
import { buildSortCommands, flattenNames, MAX_COMMAND_LENGTH, SortCommands } from "../../domain/sortCommand.js";
import { t } from "../../i18n/index.js";
import { showToast } from "../toast/toast.js";
import "./sortCommandDialog.css";

/** Añade el botón "Sort command" a `parent` (la cabecera). Al pulsarlo lee el orden actual y muestra los comandos. */
export function mountSortCommandButton(
    parent: HTMLElement | null,
    getItems: () => Promise<DashboardItem[]>
): HTMLButtonElement | null {
    if (!parent) return null;

    const button = document.createElement('button');
    button.type = 'button';
    button.id = 'btnSortCommand';
    button.className = 'sort-command-btn';
    button.textContent = t.sort.title;
    button.addEventListener('click', async () => {
        try {
            const names = flattenNames(await getItems());
            showSortCommandsDialog(buildSortCommands(names), names.length);
        } catch (err) {
            console.error("sortCommandDialog: no se pudo leer la colección:", err);
            showToast(t.sort.failed);
        }
    });

    parent.appendChild(button);
    return button;
}

export function showSortCommandsDialog(result: SortCommands, totalCharacters: number): HTMLDialogElement {

    const dialog = document.createElement('dialog');
    dialog.className = 'sort-dialog';

    const title = document.createElement('h2');
    title.className = 'sort-dialog-title';
    title.textContent = t.sort.title;
    dialog.appendChild(title);

    const summary = document.createElement('p');
    summary.className = 'sort-dialog-summary';
    const count = result.commands.length;
    summary.textContent = count === 0
        ? t.sort.empty
        : t.sort.summary(totalCharacters, count);
    dialog.appendChild(summary);

    result.commands.forEach((command, i) => {
        dialog.appendChild(renderCommand(command, i + 1, count));
    });

    if (result.skipped.length > 0) {
        const warning = document.createElement('p');
        warning.className = 'sort-dialog-warning';
        warning.textContent = t.sort.skipped(result.skipped.join(', '));
        dialog.appendChild(warning);
    }

    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'sort-dialog-close';
    close.textContent = t.close;
    close.addEventListener('click', () => dialog.close());
    dialog.appendChild(close);

    // Pulsar en el fondo cierra (mousedown: seleccionar el comando y soltar fuera no debe cerrarlo); al cerrar se elimina del DOM.
    dialog.addEventListener('mousedown', (e) => { if (e.target === dialog) dialog.close(); });
    dialog.addEventListener('close', () => dialog.remove());

    document.body.appendChild(dialog);
    dialog.showModal();
    dialog.querySelector<HTMLButtonElement>('.sort-copy')?.focus(); // si no, el foco va al texto y lo desplaza
    return dialog;
}

function renderCommand(command: string, index: number, total: number): HTMLElement {
    const section = document.createElement('section');
    section.className = 'sort-command';

    const head = document.createElement('div');
    head.className = 'sort-command-head';
    const label = document.createElement('span');
    label.textContent = t.sort.command(index, total);
    const length = document.createElement('span');
    length.className = 'sort-command-len';
    length.textContent = `${command.length} / ${MAX_COMMAND_LENGTH}`;
    head.append(label, length);

    const textarea = document.createElement('textarea');
    textarea.className = 'sort-command-text';
    textarea.readOnly = true;
    textarea.rows = 4;
    textarea.value = command;

    const copy = document.createElement('button');
    copy.type = 'button';
    copy.className = 'sort-copy';
    copy.textContent = t.sort.copy;
    copy.addEventListener('click', async () => {
        const ok = await copyText(command, textarea);
        copy.textContent = ok ? t.sort.copied : t.sort.copyFailed;
        // Con varios comandos hay que saber por cuál se va: el ya copiado se queda marcado.
        if (ok) section.classList.add('is-copied');
        setTimeout(() => { copy.textContent = section.classList.contains('is-copied') ? t.sort.copyAgain : t.sort.copy; }, 1500);
    });

    section.append(head, textarea, copy);
    return section;
}

export async function copyText(text: string, source: HTMLTextAreaElement | HTMLInputElement): Promise<boolean> {
    try {
        await navigator.clipboard.writeText(text);
        return true;
    } catch {
        source.select();
        return document.execCommand('copy');
    }
}
