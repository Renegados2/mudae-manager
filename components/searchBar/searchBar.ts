import { matchesQuery } from "../../utils/search.js";
import { addStyle } from "../../utils/styleImport.js";

const stylePath = './components/searchBar/searchBar.css';
const linkId = "searchBar";
const HIDDEN_CLASS = "is-search-hidden";

/**
 * Barra de búsqueda del dashboard. Filtra en vivo las cards del contenedor (sin repintar): se queda con las que
 * contienen lo escrito (letras seguidas) en su `data-search`. `Ctrl+K` / `⌘K` la enfoca desde cualquier punto de la página.
 * - Vale tanto para el dashboard global como para un canal; al cambiar de vista (hashchange) se vacía.
 * - Se vuelve a aplicar sola cuando el contenedor se repinta o se reordena.
 */
export function mountSearchBar(parent: HTMLElement | null, container: HTMLElement): HTMLElement | null {
    if (!parent) return null;
    addStyle(linkId, stylePath);

    const bar = document.createElement('div');
    bar.className = 'search-bar';
    bar.setAttribute('role', 'search');

    const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    icon.setAttribute('class', 'search-icon');
    icon.setAttribute('viewBox', '0 0 24 24');
    icon.setAttribute('fill', 'none');
    icon.setAttribute('stroke', 'currentColor');
    icon.setAttribute('stroke-width', '2');
    icon.setAttribute('stroke-linecap', 'round');
    icon.setAttribute('stroke-linejoin', 'round');
    icon.setAttribute('aria-hidden', 'true');
    icon.innerHTML = '<circle cx="11" cy="11" r="7"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line>';

    const input = document.createElement('input');
    input.className = 'search-input';
    input.type = 'text';
    input.placeholder = 'Search';
    input.autocomplete = 'off';
    input.spellcheck = false;
    input.setAttribute('aria-label', 'Search characters');

    const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent || '');
    const hint = document.createElement('kbd');
    hint.className = 'search-hint';
    hint.textContent = isMac ? '⌘K' : 'Ctrl K';
    hint.setAttribute('aria-hidden', 'true');

    const clear = document.createElement('button');
    clear.type = 'button';
    clear.className = 'search-clear';
    clear.textContent = '×';
    clear.title = 'Clear search';
    clear.setAttribute('aria-label', 'Clear search');

    bar.append(icon, input, hint, clear);
    parent.appendChild(bar);

    const cards = () =>
        Array.from(container.children).filter((c): c is HTMLElement => c instanceof HTMLElement && c.dataset.itemId !== undefined);

    function apply() {
        const query = input.value;
        let visible = 0;
        const all = cards();
        for (const card of all) {
            const show = matchesQuery(query, card.dataset.search ?? '');
            card.classList.toggle(HIDDEN_CLASS, !show);
            if (show) visible++;
        }
        bar.classList.toggle('has-value', query.length > 0);
        if (query.trim() && all.length > 0 && visible === 0) {
            container.dataset.noResults = `No matches for "${query.trim()}"`;
        } else {
            delete container.dataset.noResults;
        }
    }

    function reset() {
        input.value = '';
        apply();
    }

    input.addEventListener('input', apply);
    input.addEventListener('keydown', (e) => {
        if (e.key !== 'Escape') return;
        e.preventDefault();
        if (input.value) reset(); else input.blur();
    });
    clear.addEventListener('click', () => { reset(); input.focus(); });

    document.addEventListener('keydown', (e) => {
        if (e.key.toLowerCase() === 'k' && (e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey) {
            e.preventDefault(); // evita que el navegador use Ctrl+K para su propia barra
            input.focus();
            input.select();
        }
    });

    // Al repintar o reordenar el contenedor, el filtro se reaplica a las cards nuevas.
    new MutationObserver(apply).observe(container, { childList: true });
    // Cambiar de vista (dashboard <-> canal) empieza sin filtro.
    window.addEventListener('hashchange', reset);

    return bar;
}
