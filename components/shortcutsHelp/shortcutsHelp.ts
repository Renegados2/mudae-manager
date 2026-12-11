import { isTypingTarget } from "../../utils/keys.js";
import { addStyle } from "../../utils/styleImport.js";

const stylePath = './components/shortcutsHelp/shortcutsHelp.css';
const linkId = "shortcutsHelp";

interface ShortcutGroup {
    title: string;
    items: [keys: string, action: string][];
}

export const SHORTCUTS: ShortcutGroup[] = [
    {
        title: 'Global',
        items: [
            ['Ctrl K  or  /', 'Focus the search'],
            ['?', 'Show this cheat sheet'],
        ],
    },
    {
        title: 'Search',
        items: [
            ['Enter  or  ↓', 'Jump to the first result'],
            ['Esc', 'Clear the search, then leave it'],
        ],
    },
    {
        title: 'Cards',
        items: [
            ['← → ↑ ↓', 'Move between cards'],
            ['Home  End', 'First / last card'],
            ['Enter', 'Open a category'],
            ['M', 'Move a character to a category'],
            ['.  or  Menu key', 'Move menu: to top, to a position, to bottom'],
            ['Delete', 'Delete the card (asks first)'],
            ['Esc', 'Back to the dashboard (inside a category)'],
        ],
    },
    {
        title: 'Reorder',
        items: [
            ['Space', 'Grab the focused card'],
            ['← → ↑ ↓', 'Move the grabbed card'],
            ['Space  or  Enter', 'Drop it and save'],
            ['Esc', 'Cancel and put it back'],
        ],
    },
];

/** Botón "Keyboard shortcuts" en `parent` (el pie de la barra lateral) y atajo `?` que abre la chuleta. */
export function mountShortcutsHelp(parent: HTMLElement | null): HTMLButtonElement | null {
    addStyle(linkId, stylePath);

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
    button.textContent = 'Keyboard shortcuts';
    button.addEventListener('click', showShortcutsDialog);
    parent.appendChild(button);
    return button;
}

export function showShortcutsDialog(): HTMLDialogElement {
    addStyle(linkId, stylePath);
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const dialog = document.createElement('dialog');
    dialog.className = 'shortcuts-dialog';
    dialog.setAttribute('aria-label', 'Keyboard shortcuts');

    const title = document.createElement('h2');
    title.className = 'shortcuts-title';
    title.textContent = 'Keyboard shortcuts';
    dialog.appendChild(title);

    for (const group of SHORTCUTS) {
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
    close.textContent = 'Close';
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
