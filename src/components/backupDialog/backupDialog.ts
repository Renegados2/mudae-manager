import { readCollections, replaceCollections } from "../../app/collections.js";
import { BackupError, buildBackup, parseBackup } from "../../domain/backup.js";
import { CollectionWithItems } from "../../domain/collection.js";
import { collectionStats } from "../../domain/stats.js";
import { home, t } from "../../i18n/index.js";
import { keepData } from "../../lib/persist.js";
import { dialogButton, openDialog } from "../dialog/dialog.js";
import { queueToast } from "../toast/toast.js";
import "./backupDialog.css";

function summarize(content: readonly CollectionWithItems[]): string {
    const characters = content.reduce((sum, c) => sum + collectionStats(c.items).characters, 0);
    return t.backup.summary(content.length, characters);
}

function download(text: string, name: string): void {
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000); // da tiempo a que empiece la descarga
}

/** Botón "Backup" al final de `nav` (la navegación lateral, visible también en el móvil). */
export function mountBackup(nav: HTMLElement | null): void {
    if (!nav) return;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'nav-item backup-btn';
    button.innerHTML = '<svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 3h11l5 5v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"></path><path d="M7 3v5h8V3"></path><rect x="7" y="13" width="10" height="8"></rect></svg>';
    const label = document.createElement('span');
    label.textContent = t.backup.title;
    button.append(label);
    button.addEventListener('click', openBackupDialog);
    nav.append(button);
}

function openBackupDialog(): void {
    const copy = document.createElement('p');
    copy.className = 'app-dialog-copy';
    copy.textContent = t.backup.copy;

    const error = document.createElement('p');
    error.className = 'app-dialog-error';
    error.setAttribute('role', 'alert');
    error.hidden = true;
    const showError = (message: string) => { error.textContent = message; error.hidden = message === ''; };

    const file = document.createElement('input');
    file.type = 'file';
    file.accept = '.json,application/json';
    file.hidden = true;

    const actions = document.createElement('div');
    actions.className = 'app-dialog-actions';
    actions.append(
        dialogButton(t.backup.download, 'btn-primary', async () => {
            showError('');
            try {
                const now = new Date();
                const pad = (n: number) => String(n).padStart(2, '0');
                const day = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
                download(buildBackup(await readCollections(true), now), `mudae-manager-${day}.json`);
                keepData();
            } catch (err) {
                console.error("backupDialog: no se pudo crear la copia:", err);
                showError(t.backup.downloadFailed);
            }
        }),
        dialogButton(t.backup.restore, 'btn-secondary', () => file.click()),
        file,
    );

    const review = document.createElement('div');
    review.className = 'backup-review';
    review.hidden = true;

    file.addEventListener('change', async () => {
        const chosen = file.files?.[0];
        file.value = '';
        if (!chosen) return;
        showError('');
        review.hidden = true;
        try {
            const content = parseBackup(await chosen.text());
            askToReplace(content, summarize(await readCollections()));
        } catch (err) {
            console.error("backupDialog: el archivo no vale:", err);
            showError(err instanceof BackupError ? t.backup.problems[err.problem] : t.backup.restoreFailed);
        }
    });

    /** El archivo ya está validado: enseña qué se pierde y qué entra, y espera el sí. */
    function askToReplace(content: CollectionWithItems[], now: string) {
        const summary = summarize(content);
        const text = document.createElement('p');
        text.textContent = t.backup.confirm(now, summary);
        const replace = dialogButton(t.backup.replace, 'btn-danger', async () => {
            replace.disabled = true;
            try {
                await replaceCollections(content);
                keepData();
                queueToast(t.backup.restored(summary));
                location.assign(home); // carga completa: los ids han cambiado y la dirección actual ya no vale
            } catch (err) {
                console.error("backupDialog: no se pudo restaurar:", err);
                replace.disabled = false;
                showError(t.backup.restoreFailed);
            }
        });
        const buttons = document.createElement('div');
        buttons.className = 'app-dialog-actions';
        buttons.append(replace, dialogButton(t.backup.cancel, 'btn-secondary', () => { review.hidden = true; }));
        review.replaceChildren(text, buttons);
        review.hidden = false;
        replace.focus();
    }

    openDialog(t.backup.title, copy, actions, review, error);
}
