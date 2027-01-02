import { openHistory } from "../../app/collections.js";
import { byDifference, ImportRecord, KakeraChange, overallChanges } from "../../domain/history.js";
import { t } from "../../i18n/index.js";
import { openDialog } from "../dialog/dialog.js";
import "./kakeraHistory.css";

const SVG = 'http://www.w3.org/2000/svg';
const WIDTH = 400;
const HEIGHT = 120;
const PADDING = 8; // para que no se corten los puntos de los extremos

/** Botón "Kakera history" en `nav` (la navegación lateral). El historial no se lee hasta pulsarlo. */
export function mountHistory(nav: HTMLElement | null): void {
    if (!nav) return;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'nav-item';
    button.setAttribute('aria-haspopup', 'dialog');
    button.innerHTML = '<svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 17l6-6 4 4 8-8"></path><path d="M15 7h6v6"></path></svg>';
    const label = document.createElement('span');
    label.textContent = t.history.title;
    button.append(label);
    button.addEventListener('click', () => { void openHistoryDialog(); });
    nav.append(button);
}

async function openHistoryDialog(): Promise<void> {
    let content: HTMLElement[];
    try {
        const { name, records } = await openHistory();
        content = [text('p', 'app-dialog-copy', records.length > 0 ? t.history.copy(name) : t.history.empty), ...historyContent(records)];
    } catch (err) {
        console.error("kakeraHistory: no se pudo leer el historial:", err);
        content = [text('p', 'app-dialog-error', t.history.failed)];
    }
    if (document.querySelector('dialog[open]')) return; // segunda pulsación mientras se leía
    openDialog(t.history.title, ...content);
}

/** Gráfica del total, cambios acumulados e importaciones, la más reciente primero. */
function historyContent(records: readonly ImportRecord[]): HTMLElement[] {
    if (records.length === 0) return [];
    const content: HTMLElement[] = [];
    if (records.length > 1) {
        content.push(totalChart(records));
        const overall = overallChanges(records);
        if (overall.length > 0) content.push(entry(t.history.overall(t.history.day(records[0].date)), '', overall));
        content.push(text('h3', 'history-heading', t.history.imports));
    }
    for (const record of [...records].reverse()) {
        content.push(entry(t.history.date(record.date), t.history.total(record.kakera), record.changes, record.added, record.removed));
    }
    return content;
}

/** Una línea con su resumen, que se abre para ver los personajes. Sin cambios de kakera no hay nada que abrir. */
function entry(title: string, total: string, changes: readonly KakeraChange[], added = 0, removed = 0): HTMLElement {
    const up = changes.filter(([, before, after]) => after > before).length;
    const head = [
        text('span', 'history-title', title),
        text('span', 'history-total', total),
        text('span', 'history-summary', t.history.summary(up, changes.length - up, added, removed)),
    ];
    if (changes.length === 0) {
        const plain = document.createElement('div');
        plain.className = 'history-entry history-head';
        plain.append(...head);
        return plain;
    }
    const details = document.createElement('details');
    details.className = 'history-entry';
    const summary = document.createElement('summary');
    summary.className = 'history-head';
    summary.append(...head);
    details.append(summary);
    // Las filas se crean al abrirlo: pueden ser miles en cada importación.
    details.addEventListener('toggle', () => {
        const list = document.createElement('ul');
        list.append(...byDifference(changes).map(row));
        details.append(list);
    }, { once: true });
    return details;
}

function row([name, before, after]: KakeraChange): HTMLLIElement {
    const li = document.createElement('li');
    li.append(
        text('span', 'history-name', name),
        text('span', 'history-values', t.history.change(before, after)),
        text('span', after > before ? 'history-up' : 'history-down', t.history.difference(after - before)),
    );
    return li;
}

/** Línea del total en el tiempo. Encima se lee el último valor o, al pasar por la gráfica, el del punto más cercano. */
function totalChart(records: readonly ImportRecord[]): HTMLElement {
    const first = records[0];
    const last = records[records.length - 1];
    const totals = records.map(r => r.kakera);
    const min = Math.min(...totals);
    const range = Math.max(...totals) - min;
    const points = records.map(r => ({
        record: r,
        x: PADDING + (WIDTH - 2 * PADDING) * (last.date > first.date ? (r.date - first.date) / (last.date - first.date) : 1),
        y: range > 0 ? HEIGHT - PADDING - (HEIGHT - 2 * PADDING) * (r.kakera - min) / range : HEIGHT / 2,
    }));

    const value = text('strong', '', '');
    const date = text('span', '', '');
    const readout = document.createElement('p');
    readout.className = 'history-readout';
    readout.append(value, date);

    const svg = svgElement('svg', { viewBox: `0 0 ${WIDTH} ${HEIGHT}`, role: 'img' });
    svg.setAttribute('aria-label', t.history.chartLabel(
        `${t.history.total(first.kakera)} (${t.history.day(first.date)})`, `${t.history.total(last.kakera)} (${t.history.day(last.date)})`));
    const guide = svgElement('line', { class: 'history-guide', y1: 0, y2: HEIGHT });
    const marker = svgElement('circle', { class: 'history-marker', r: 5 });
    svg.append(guide, svgElement('polyline', { class: 'history-line', points: points.map(p => `${p.x},${p.y}`).join(' ') }), marker);

    const show = (point: typeof points[number]) => {
        value.textContent = t.history.total(point.record.kakera);
        date.textContent = t.history.date(point.record.date);
        for (const end of ['x1', 'x2']) guide.setAttribute(end, String(point.x));
        marker.setAttribute('cx', String(point.x));
        marker.setAttribute('cy', String(point.y));
    };
    const pick = (e: PointerEvent) => {
        const box = svg.getBoundingClientRect();
        const x = (e.clientX - box.left) / box.width * WIDTH;
        show(points.reduce((near, p) => Math.abs(p.x - x) < Math.abs(near.x - x) ? p : near));
    };
    svg.addEventListener('pointerdown', pick);
    svg.addEventListener('pointermove', pick);
    svg.addEventListener('pointerleave', () => show(points[points.length - 1]));
    show(points[points.length - 1]);

    const axis = document.createElement('p');
    axis.className = 'history-axis';
    axis.append(text('span', '', t.history.day(first.date)), text('span', '', t.history.day(last.date)));

    const chart = document.createElement('div');
    chart.className = 'history-chart';
    chart.append(readout, svg, axis);
    return chart;
}

function svgElement(name: string, attributes: Record<string, string | number>): SVGElement {
    const element = document.createElementNS(SVG, name);
    for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, String(value));
    return element;
}

function text(tag: string, className: string, content: string): HTMLElement {
    const element = document.createElement(tag);
    if (className) element.className = className;
    element.textContent = content;
    return element;
}
