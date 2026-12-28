import { openCollection, readCollections } from "../../app/collections.js";
import { jumpTo } from "../../app/jump.js";
import { findPlaces, listPlaces, Place } from "../../domain/quickFind.js";
import { t } from "../../i18n/index.js";
import { openPicker } from "../categoryPicker/categoryPicker.js";
import { showToast } from "../toast/toast.js";
import { setCharacterImage } from "../../lib/characterImage.js";
import "./quickFinder.css";

/** Con más, la lista no se puede leer: es mejor seguir escribiendo. */
const MAX_RESULTS = 50;
const DIALOG_CLASS = 'quick-finder';

const ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle><polygon points="16 8 13.5 13.5 8 16 10.5 10.5"></polygon></svg>';

/**
 * Buscador rápido, como el de Discord: `Ctrl+K` / `⌘K` o el botón que añade a `parent` (la cabecera). Busca categorías y
 * personajes en todas las colecciones y salta al elegido. Pulsar `Ctrl+K` otra vez lo cierra.
 */
export function mountQuickFinder(parent: HTMLElement | null): void {
    document.addEventListener('keydown', (e) => {
        if (e.key.toLowerCase() !== 'k' || !(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey) return;
        e.preventDefault(); // evita la barra de Ctrl+K del navegador
        if (e.repeat) return;
        const dialog = document.querySelector<HTMLDialogElement>('dialog[open]');
        if (!dialog) void openQuickFinder();
        else if (dialog.classList.contains(DIALOG_CLASS)) dialog.close();
    });

    if (!parent) return;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'finder-btn';
    button.title = t.finder.title;
    button.setAttribute('aria-label', t.finder.title);
    button.innerHTML = ICON;
    const label = document.createElement('span');
    label.textContent = t.finder.button;
    const hint = document.createElement('kbd');
    hint.textContent = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent) ? '⌘K' : 'Ctrl K';
    button.append(label, hint);
    button.addEventListener('click', () => { void openQuickFinder(); });
    parent.appendChild(button);
}

async function openQuickFinder(): Promise<void> {
    let severalCollections = false;

    async function load(): Promise<Place[]> {
        const [content, { current }] = await Promise.all([readCollections(), openCollection()]);
        severalCollections = content.length > 1;
        return listPlaces(content, current.id);
    }

    try {
        const place = await openPicker<Place>({
            title: t.finder.title,
            placeholder: t.finder.placeholder,
            className: DIALOG_CLASS,
            options: load(),
            search: findPlaces,
            limit: MAX_RESULTS,
            paint: (row, option) => paintPlace(row, option, severalCollections),
            message: (query, found) => {
                if (found > MAX_RESULTS) return t.finder.more(MAX_RESULTS, found);
                if (found > 0) return '';
                return query.trim() ? t.search.noMatches(query.trim()) : t.finder.start;
            },
        });
        if (place) await jumpTo(place);
    } catch (err) {
        console.error("El buscador rápido ha fallado:", err);
        showToast(t.finder.failed);
    }
}

/** Una línea: imagen o `#`, nombre y, a la derecha, dónde está. */
function paintPlace(row: HTMLElement, place: Place, severalCollections: boolean): void {
    let icon: HTMLElement;
    if (place.type === 'group') {
        icon = document.createElement('span');
        icon.textContent = '#';
    } else {
        const img = document.createElement('img');
        img.loading = 'lazy';
        img.alt = '';
        setCharacterImage(img, place.imgUrl ?? '', place.name);
        icon = img;
    }
    icon.className = 'finder-icon';

    const name = document.createElement('span');
    name.className = 'finder-name';
    name.textContent = place.name;
    const where = document.createElement('span');
    where.className = 'finder-where';
    where.textContent = [place.group && `# ${place.group.name}`, severalCollections && place.collectionName].filter(Boolean).join(' · ');
    row.append(icon, name, ' ', where);
}
