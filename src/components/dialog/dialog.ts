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
    // El teclado del móvil tapa la página sin encogerla: el diálogo se ajusta a lo que queda a la vista y se desplaza por dentro.
    const viewport = window.visualViewport;
    const fit = () => {
        dialog.style.setProperty('--visible-height', `${viewport!.height * viewport!.scale}px`);
        const field = document.activeElement;
        if (field instanceof HTMLInputElement && dialog.contains(field)) field.scrollIntoView({ block: 'nearest' });
    };
    viewport?.addEventListener('resize', fit);

    dialog.addEventListener('close', () => {
        viewport?.removeEventListener('resize', fit);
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
