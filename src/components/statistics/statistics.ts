import { OpenCollection } from "../../app/collections.js";
import DashboardItem from "../../domain/dashboardItem.js";
import { statistics } from "../../domain/stats.js";
import { t } from "../../i18n/index.js";
import { openDialog } from "../dialog/dialog.js";
import "./statistics.css";

type Read = () => Promise<{ collection: OpenCollection["current"]; items: DashboardItem[] }>;

/**
 * Botón con una gráfica a la derecha del título: abre las estadísticas de la colección abierta y, con `history`,
 * una segunda pestaña con el historial de kakera. Devuelve el botón para ocultarlo donde no toque.
 */
export function mountStatistics(title: HTMLElement, read: Read, history?: () => Promise<HTMLElement[]>): HTMLButtonElement {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'statistics-btn';
    button.title = history ? t.statistics.open : t.statistics.title;
    button.setAttribute('aria-label', button.title);
    button.setAttribute('aria-haspopup', 'dialog');
    button.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"></path></svg>';
    button.addEventListener('click', () => { void open(read, history); });

    const row = element('div', 'title-row');
    title.before(row);
    row.append(title, button);
    return button;
}

/** Botones para cambiar entre las dos vistas del diálogo. El historial se lee la primera vez que se pide. */
function tabs(overview: HTMLElement[], history: () => Promise<HTMLElement[]>): HTMLElement[] {
    const bar = element('div', 'stats-tabs');
    const now = element('div', '');
    now.append(...overview);
    const past = element('div', '');
    past.hidden = true;
    let loaded = false;
    const buttons = [t.statistics.overview, t.history.title].map((label, index) => {
        const button = element('button', 'stats-tab', label);
        button.type = 'button';
        button.setAttribute('aria-pressed', String(index === 0));
        button.addEventListener('click', () => {
            buttons.forEach((other, i) => other.setAttribute('aria-pressed', String(i === index)));
            now.hidden = index !== 0;
            past.hidden = index !== 1;
            if (index === 1 && !loaded) {
                loaded = true;
                void history().then(content => past.append(...content));
            }
        });
        return button;
    });
    bar.append(...buttons);
    return [bar, now, past];
}

function element<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text?: string): HTMLElementTagNameMap[K] {
    const node = document.createElement(tag);
    node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
}

async function open(read: Read, history?: () => Promise<HTMLElement[]>): Promise<void> {
    let data: Awaited<ReturnType<Read>>;
    try {
        data = await read();
    } catch (err) {
        console.error(err);
        openDialog(t.statistics.title, element('p', 'app-dialog-error', t.statistics.failed));
        return;
    }
    if (document.querySelector('dialog[open]')) return; // segunda pulsación mientras se leía
    const content = overview(data);
    openDialog(t.statistics.title, ...history ? tabs(content, history) : content);
}

function overview(data: Awaited<ReturnType<Read>>): HTMLElement[] {
    const stats = statistics(data.items);
    const content: HTMLElement[] = [element('p', 'app-dialog-copy', t.statistics.copy(data.collection.name))];
    if (stats.characters === 0) {
        return [...content, element('p', 'app-dialog-copy', t.statistics.empty)];
    }

    const totals = element('dl', 'stats-totals');
    for (const [name, value] of [[t.statistics.characters, stats.characters], [t.statistics.kakera, stats.kakera], [t.statistics.average, stats.average]] as const) {
        const box = element('div', 'stats-total');
        box.append(element('dt', '', name), element('dd', '', value.toLocaleString()));
        totals.append(box);
    }
    content.push(totals);

    const top = element('ol', 'stats-list stats-top');
    for (const character of stats.top) {
        const row = element('li', '');
        row.append(element('span', 'stats-name', character.name), element('span', 'stats-value', t.statistics.value(character.kakera)));
        top.append(row);
    }
    content.push(element('h3', 'stats-heading', t.statistics.top(stats.top.length)), top);

    if (stats.categories.length) {
        const list = element('ul', 'stats-list');
        // La barra se mide respecto a la categoría de más valor.
        const best = Math.max(...stats.categories.map(c => c.kakera), 1);
        for (const category of stats.categories) {
            const row = element('li', '');
            const name = category.name === null ? t.statistics.uncategorized : `# ${category.name}`;
            const bar = element('span', 'stats-bar');
            bar.style.width = `${category.kakera / best * 100}%`;
            bar.setAttribute('aria-hidden', 'true');
            row.append(element('span', 'stats-name', name), element('span', 'stats-value', t.statistics.value(category.kakera)),
                element('span', 'stats-detail', t.statistics.row(category.characters, category.average)), bar);
            list.append(row);
        }
        content.push(element('h3', 'stats-heading', t.statistics.categories), list);
    }
    return content;
}
