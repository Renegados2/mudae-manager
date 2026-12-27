import { isTypingTarget } from "../../lib/keys.js";
import { t } from "../../i18n/index.js";
import "./shortcutsHelp.css";

/** Botón "Keyboard shortcuts" en `parent` (el pie de la barra lateral) y atajo `?` que abre la chuleta. */
export function mountShortcutsHelp(parent: HTMLElement | null): HTMLButtonElement | null {

    document.addEventListener('keydown', (e) => {
        if (e.key !== '?' || e.ctrlKey || e.metaKey || e.altKey) return;
        if (isTypingTarget(e.target) || document.querySelector('dialog[open]')) return;
        e.preventDefault();
        showShortcutsDialog();
    });

    if (!parent) return null;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'shortcuts-btn';
    button.textContent = t.shortcuts.title;
    button.addEventListener('click', showShortcutsDialog);
    parent.appendChild(button);
    return button;
}

export function showShortcutsDialog(): HTMLDialogElement {
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const dialog = document.createElement('dialog');
    dialog.className = 'shortcuts-dialog';
    dialog.setAttribute('aria-label', t.shortcuts.title);

    const title = document.createElement('h2');
    title.className = 'shortcuts-title';
    title.textContent = t.shortcuts.title;
    dialog.appendChild(title);

    for (const group of t.shortcuts.groups) {
        const section = document.createElement('section');
        section.className = 'shortcuts-group';
        const heading = document.createElement('h3');
        heading.textContent = group.title;
        const list = document.createElement('dl');
        for (const [keys, action] of group.items) {
            const dt = document.createElement('dt');
            const kbd = document.createElement('kbd');
            kbd.textContent = keys;
            dt.appendChild(kbd);
            const dd = document.createElement('dd');
            dd.textContent = action;
            list.append(dt, dd);
        }
        section.append(heading, list);
        dialog.appendChild(section);
    }

    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'shortcuts-close';
    close.textContent = t.close;
    close.addEventListener('click', () => dialog.close());
    dialog.appendChild(close);

    dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });
    dialog.addEventListener('close', () => {
        dialog.remove();
        previousFocus?.focus();
    });

    document.body.appendChild(dialog);
    dialog.showModal();
    close.focus();
    return dialog;
}
