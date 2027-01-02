import { announce } from "../../lib/announce.js";
import { CLEAR_FILTERS_EVENT, FILTERED_EVENT } from "../../app/channels.js";
import { SEARCH_HIDDEN_CLASS, visibleCards } from "../../grid/gridCards.js";
import { isTypingTarget } from "../../lib/keys.js";
import { inKakeraRange, matchesQuery } from "../../domain/search.js";
import { mountKakeraFilter } from "../kakeraFilter/kakeraFilter.js";
import { mountLayoutToggle } from "../layoutToggle/layoutToggle.js";
import { t } from "../../i18n/index.js";
import "./searchBar.css";

/**
 * Barra de búsqueda del dashboard. Filtra en vivo las cards del contenedor (sin repintar): se queda con las que
 * contienen lo escrito (letras seguidas) en su `data-search`. `/` la enfoca desde cualquier punto de la página;
 * `Enter` o `↓` saltan a la primera card visible.
 * - Vale tanto para el dashboard global como para un canal; al cambiar de vista (hashchange) se vacía.
 * - Se vuelve a aplicar sola cuando el contenedor se repinta o se reordena.
 */
export function mountSearchBar(parent: HTMLElement | null, container: HTMLElement): HTMLElement | null {
    if (!parent) return null;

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
    input.placeholder = t.search.placeholder;
    input.autocomplete = 'off';
    input.spellcheck = false;
    input.enterKeyHint = 'search';
    input.setAttribute('aria-label', t.search.label);

    const hint = document.createElement('kbd');
    hint.className = 'search-hint';
    hint.textContent = '/';
    hint.setAttribute('aria-hidden', 'true');

    const clear = document.createElement('button');
    clear.type = 'button';
    clear.className = 'search-clear';
    clear.textContent = '×';
    clear.title = t.search.clear;
    clear.setAttribute('aria-label', t.search.clear);

    bar.append(icon, input, hint, clear);
    parent.appendChild(bar);
    const kakera = mountKakeraFilter(bar, onInput);
    mountLayoutToggle(bar, container);

    const cards = () =>
        Array.from(container.children).filter((c): c is HTMLElement => c instanceof HTMLElement && c.dataset.itemId !== undefined);

    function apply(): number {
        const query = input.value;
        let visible = 0;
        const all = cards();
        const range = kakera.range();
        for (const card of all) {
            const values = (card.dataset.kakera ?? '').split(' ').filter(Boolean).map(Number);
            const show = matchesQuery(query, card.dataset.search ?? '') && inKakeraRange(values, range);
            card.classList.toggle(SEARCH_HIDDEN_CLASS, !show);
            if (show) visible++;
        }
        bar.classList.toggle('has-value', query.length > 0);
        if ((query.trim() || kakera.active()) && all.length > 0 && visible === 0) {
            container.dataset.noResults = query.trim() ? t.search.noMatches(query.trim()) : t.range.noMatches;
        } else {
            delete container.dataset.noResults;
        }
        // El subtítulo pasa a "X of Y" con cualquiera de los dos filtros.
        container.toggleAttribute('data-filtered', query.trim() !== '' || kakera.active());
        container.dispatchEvent(new Event(FILTERED_EVENT));
        return visible;
    }

    /** Filtra al teclear y avisa del número de resultados a los lectores de pantalla. */
    function onInput() {
        const visible = apply();
        if (!input.value.trim() && !kakera.active()) return;
        // Con la página bajada, los resultados quedarían por encima de lo que se ve.
        if (window.scrollY > 0) window.scrollTo(0, 0);
        announce(t.search.results(visible));
    }

    /** Vacía el texto; con `all`, también el rango de kakera. */
    function reset(all = false) {
        input.value = '';
        if (all) kakera.reset();
        apply();
    }

    input.addEventListener('input', onInput);
    input.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            e.preventDefault();
            if (input.value) reset(); else input.blur();
        } else if ((e.key === 'Enter' || e.key === 'ArrowDown') && !e.isComposing) {
            const first = visibleCards(container)[0];
            if (first) {
                e.preventDefault();
                first.focus();
            }
        }
    });
    clear.addEventListener('click', () => { reset(); input.focus(); });

    document.addEventListener('keydown', (e) => {
        const slash = e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey
            && !isTypingTarget(e.target) && !document.querySelector('dialog[open]');
        if (!slash) return;
        e.preventDefault(); // evita que "/" se escriba en el campo
        input.focus();
        input.select();
    });

    // Al repintar o reordenar el contenedor, el filtro se reaplica a las cards nuevas.
    new MutationObserver(apply).observe(container, { childList: true });
    // Cambiar de vista (dashboard <-> canal) empieza sin filtro.
    window.addEventListener('hashchange', () => reset(true));
    container.addEventListener(CLEAR_FILTERS_EVENT, () => reset(true));

    return bar;
}
