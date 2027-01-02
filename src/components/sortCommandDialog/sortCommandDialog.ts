import { markOrderSent, saveDiscordOrder } from "../../app/actions.js";
import { DiscordOrder } from "../../domain/collection.js";
import DashboardItem from "../../domain/dashboardItem.js";
import { buildChangeCommands, buildSortCommands, flattenNames, MAX_COMMAND_LENGTH } from "../../domain/sortCommand.js";
import { t } from "../../i18n/index.js";
import { showToast } from "../toast/toast.js";
import "./sortCommandDialog.css";

export interface SortSource {
    collectionId: number;
    items: DashboardItem[];
    /** Lo que se sabe del orden que hay en Discord. */
    order: DiscordOrder;
}

/** Añade el botón "Sort command" a `parent` (la cabecera). Al pulsarlo lee el orden actual y muestra los comandos. */
export function mountSortCommandButton(parent: HTMLElement | null, getSource: () => Promise<SortSource>): HTMLButtonElement | null {
    if (!parent) return null;

    const button = document.createElement('button');
    button.type = 'button';
    button.id = 'btnSortCommand';
    button.className = 'sort-command-btn';
    button.textContent = t.sort.title;
    button.addEventListener('click', async () => {
        try {
            showSortCommandsDialog(await getSource());
        } catch (err) {
            console.error("sortCommandDialog: no se pudo leer la colección:", err);
            showToast(t.sort.failed);
        }
    });

    parent.appendChild(button);
    return button;
}

const sameOrder = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((name, i) => name === b[i]);

function paragraph(className: string, text: string): HTMLParagraphElement {
    const p = document.createElement('p');
    p.className = className;
    p.textContent = text;
    return p;
}

function button(className: string, text: string, onClick: () => void): HTMLButtonElement {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = className;
    b.textContent = text;
    b.addEventListener('click', onClick);
    return b;
}

export function showSortCommandsDialog({ collectionId, items, order: initial }: SortSource): HTMLDialogElement {
    const names = flattenNames(items);
    const full = buildSortCommands(names);
    const sendable = full.skipped.length > 0 ? names.filter(name => !full.skipped.includes(name)) : names;

    let order = initial;
    // Si se copió algo y no se dijo si se envió, no se sabe de qué orden partir hasta que lo aclare.
    let pending = order.copied !== undefined && !(order.known && sameOrder(order.copied, order.known));
    let onlyChanges = true;

    const save = async (next: DiscordOrder) => {
        order = next;
        try {
            await saveDiscordOrder(collectionId, next);
        } catch (err) {
            console.error("sortCommandDialog: no se pudo guardar el orden de Discord:", err);
            showToast(t.sort.markFailed);
        }
    };
    /** Con la pregunta sin contestar, el orden anterior tampoco es seguro: se olvida. */
    const copied = () => { void save({ known: pending ? undefined : order.known, copied: sendable }); };

    const dialog = document.createElement('dialog');
    dialog.className = 'sort-dialog';
    const title = document.createElement('h2');
    title.className = 'sort-dialog-title';
    title.textContent = t.sort.title;
    const body = document.createElement('div');

    const answer = (next: DiscordOrder) => {
        pending = false;
        void save(next);
        paint();
        focusFirst();
    };

    const paint = () => {
        body.replaceChildren();
        if (names.length === 0) {
            body.append(paragraph('sort-dialog-summary', t.sort.empty));
            return;
        }

        const changes = pending || !order.known ? null : buildChangeCommands(order.known, names);
        if (pending) {
            const question = document.createElement('section');
            question.className = 'sort-pending';
            const answers = document.createElement('div');
            answers.className = 'sort-actions';
            answers.append(
                button('sort-answer', t.sort.pendingYes, () => answer({ known: order.copied })),
                button('sort-answer', t.sort.pendingNo, () => answer({ known: order.known })),
                button('sort-answer', t.sort.pendingUnsure, () => answer({})),
            );
            question.append(paragraph('sort-pending-title', t.sort.pending), paragraph('sort-dialog-note', t.sort.pendingNote), answers);
            body.append(question);
        } else if (changes) {
            const modes = document.createElement('div');
            modes.className = 'sort-modes';
            modes.setAttribute('role', 'group');
            modes.setAttribute('aria-label', t.sort.modes);
            for (const value of [true, false]) {
                const mode = button('sort-mode', value ? t.sort.changes : t.sort.full, () => {
                    onlyChanges = value;
                    paint();
                    body.querySelector<HTMLElement>('.sort-mode[aria-pressed="true"]')?.focus();
                });
                mode.setAttribute('aria-pressed', String(value === onlyChanges));
                modes.append(mode);
            }
            body.append(modes);
        }

        const short = onlyChanges ? changes : null;
        const commands = short ?? full.commands;
        const count = commands.length;
        if (short && count === 0) {
            body.append(paragraph('sort-dialog-summary', t.sort.unchanged));
            return;
        }

        body.append(paragraph('sort-dialog-summary', short ? t.sort.changesSummary(count) : t.sort.summary(names.length, count)));
        commands.forEach((command, i) => body.append(renderCommand(command, i + 1, count, copied)));
        if (full.skipped.length > 0) body.append(paragraph('sort-dialog-warning', t.sort.skipped(full.skipped.join(', '))));
        if (count === 0) return;

        if (short) body.append(paragraph('sort-dialog-note', t.sort.changesNote));
        else if (order.known && !changes && !pending) body.append(paragraph('sort-dialog-note', t.sort.fullIsShorter));
        else if (!order.known) body.append(paragraph('sort-dialog-note', t.sort.sentHint));
        body.append(button('sort-sent', t.sort.sent(count), () => {
            dialog.close();
            // Deshacer vuelve a lo que se sabía; lo copiado queda como duda y se pregunta la próxima vez.
            void markOrderSent(collectionId, sendable, order);
        }));
    };
    // Si no, el foco va al texto del comando y lo desplaza.
    const focusFirst = () => (body.querySelector<HTMLElement>('.sort-answer') ?? body.querySelector<HTMLElement>('.sort-copy') ?? close).focus();

    const close = button('sort-dialog-close', t.close, () => dialog.close());
    dialog.append(title, body, close);
    paint();

    // Pulsar en el fondo cierra (mousedown: seleccionar el comando y soltar fuera no debe cerrarlo); al cerrar se elimina del DOM.
    dialog.addEventListener('mousedown', (e) => { if (e.target === dialog) dialog.close(); });
    dialog.addEventListener('close', () => dialog.remove());

    document.body.appendChild(dialog);
    dialog.showModal();
    focusFirst();
    return dialog;
}

function renderCommand(command: string, index: number, total: number, onCopied: () => void): HTMLElement {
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
    textarea.rows = command.length > 200 ? 4 : 2;
    textarea.value = command;

    const copy = document.createElement('button');
    copy.type = 'button';
    copy.className = 'sort-copy';
    copy.textContent = t.sort.copy;
    copy.addEventListener('click', async () => {
        const ok = await copyText(command, textarea);
        copy.textContent = ok ? t.sort.copied : t.sort.copyFailed;
        // Con varios comandos hay que saber por cuál se va: el ya copiado se queda marcado.
        if (ok) {
            section.classList.add('is-copied');
            onCopied();
        }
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
