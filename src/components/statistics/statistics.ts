import { OpenCollection } from "../../app/collections.js";
import DashboardItem from "../../domain/dashboardItem.js";
import { statistics } from "../../domain/stats.js";
import { t } from "../../i18n/index.js";
import { openDialog } from "../dialog/dialog.js";
import "./statistics.css";

type Read = () => Promise<{ collection: OpenCollection["current"]; items: DashboardItem[] }>;

/** Botón "Statistics" en `nav`: totales, media, top 10 y valor por categoría de la colección abierta. */
export function mountStatistics(nav: HTMLElement | null, read: Read): void {
    if (!nav) return;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'nav-item statistics-btn';
    button.innerHTML = '<svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"></path></svg>';
    const label = document.createElement('span');
    label.textContent = t.statistics.title;
    button.append(label);
    button.addEventListener('click', () => { void open(read); });
    nav.append(button);
}

function element<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text?: string): HTMLElementTagNameMap[K] {
    const node = document.createElement(tag);
    node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
}

async function open(read: Read): Promise<void> {
    let data: Awaited<ReturnType<Read>>;
    try {
        data = await read();
    } catch (err) {
        console.error(err);
        openDialog(t.statistics.title, element('p', 'app-dialog-error', t.statistics.failed));
        return;
    }
    const stats = statistics(data.items);
    const content: HTMLElement[] = [element('p', 'app-dialog-copy', t.statistics.copy(data.collection.name))];
    if (stats.characters === 0) {
        openDialog(t.statistics.title, ...content, element('p', 'app-dialog-copy', t.statistics.empty));
        return;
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
    openDialog(t.statistics.title, ...content);
}
