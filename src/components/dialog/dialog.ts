import { t } from "../../i18n/index.js";
import "./dialog.css";

/** Diálogo modal con título y botón de cerrar. Se cierra con Esc o pulsando fuera, y devuelve el foco a donde estaba. */
export function openDialog(title: string, ...content: HTMLElement[]): HTMLDialogElement {
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const dialog = document.createElement('dialog');
    dialog.className = 'app-dialog';
    dialog.setAttribute('aria-label', title);

    const head = document.createElement('div');
    head.className = 'app-dialog-head';
    const heading = document.createElement('h2');
    heading.textContent = title;
    const close = dialogButton('×', 'app-dialog-close', () => dialog.close());
    close.setAttribute('aria-label', t.close);
    head.append(heading, close);
    dialog.append(head, ...content);

    // mousedown y no click: seleccionar texto y soltar fuera no debe cerrarlo.
    dialog.addEventListener('mousedown', (e) => { if (e.target === dialog) dialog.close(); });
    dialog.addEventListener('close', () => {
        dialog.remove();
        previousFocus?.focus();
    });

    document.body.appendChild(dialog);
    dialog.showModal();
    return dialog;
}

export function dialogButton(label: string, className: string, onClick?: () => void): HTMLButtonElement {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = className;
    button.textContent = label;
    if (onClick) button.addEventListener('click', onClick);
    return button;
}
