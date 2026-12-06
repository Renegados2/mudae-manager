import DashboardItem from "../../models/dashboardItem";
import { buildSortCommands, flattenNames, MAX_COMMAND_LENGTH, SortCommands } from "../../utils/sortCommand.js";
import { addStyle } from "../../utils/styleImport.js";

const stylePath = './components/sortCommandDialog/sortCommandDialog.css';
const linkId = "sortCommandDialog";

/** Añade el botón "Sort command" a `parent` (la cabecera). Al pulsarlo lee el orden actual y muestra los comandos. */
export function mountSortCommandButton(
    parent: HTMLElement | null,
    getItems: () => Promise<DashboardItem[]>
): HTMLButtonElement | null {
    if (!parent) return null;
    addStyle(linkId, stylePath);

    const button = document.createElement('button');
    button.type = 'button';
    button.id = 'btnSortCommand';
    button.className = 'sort-command-btn';
    button.textContent = 'Sort command';
    button.addEventListener('click', async () => {
        const names = flattenNames(await getItems());
        showSortCommandsDialog(buildSortCommands(names), names.length);
    });

    parent.appendChild(button);
    return button;
}

export function showSortCommandsDialog(result: SortCommands, totalCharacters: number): HTMLDialogElement {
    addStyle(linkId, stylePath);

    const dialog = document.createElement('dialog');
    dialog.className = 'sort-dialog';

    const title = document.createElement('h2');
    title.className = 'sort-dialog-title';
    title.textContent = 'Sort command';
    dialog.appendChild(title);

    const summary = document.createElement('p');
    summary.className = 'sort-dialog-summary';
    const count = result.commands.length;
    summary.textContent = count === 0
        ? 'No characters to sort.'
        : `${totalCharacters} characters in ${count} command${count === 1 ? '' : 's'}. Send them to Discord in this order:`;
    dialog.appendChild(summary);

    result.commands.forEach((command, i) => {
        dialog.appendChild(renderCommand(command, i + 1, count));
    });

    if (result.skipped.length > 0) {
        const warning = document.createElement('p');
        warning.className = 'sort-dialog-warning';
        warning.textContent = `Not included (name too long for one command): ${result.skipped.join(', ')}`;
        dialog.appendChild(warning);
    }

    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'sort-dialog-close';
    close.textContent = 'Close';
    close.addEventListener('click', () => dialog.close());
    dialog.appendChild(close);

    // Clic en el fondo (fuera del contenido) cierra; al cerrar se elimina del DOM.
    dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });
    dialog.addEventListener('close', () => dialog.remove());

    document.body.appendChild(dialog);
    dialog.showModal();
    return dialog;
}

function renderCommand(command: string, index: number, total: number): HTMLElement {
    const section = document.createElement('section');
    section.className = 'sort-command';

    const head = document.createElement('div');
    head.className = 'sort-command-head';
    const label = document.createElement('span');
    label.textContent = total === 1 ? 'Command' : `Command ${index} of ${total}`;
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
    copy.textContent = 'Copy';
    copy.addEventListener('click', async () => {
        const ok = await copyText(command, textarea);
        copy.textContent = ok ? 'Copied!' : 'Copy failed';
        setTimeout(() => { copy.textContent = 'Copy'; }, 1500);
    });

    section.append(head, textarea, copy);
    return section;
}

async function copyText(text: string, source: HTMLTextAreaElement): Promise<boolean> {
    try {
        await navigator.clipboard.writeText(text);
        return true;
    } catch {
        source.select();
        return document.execCommand('copy');
    }
}
