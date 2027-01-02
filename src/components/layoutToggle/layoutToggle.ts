import { t } from "../../i18n/index.js";
import "./layoutToggle.css";

const LAYOUT_KEY = "mudae:layout";

/** Botón, dentro de `bar`, que cambia entre cuadrícula y lista compacta (`data-layout="list"`). Se recuerda en este navegador. */
export function mountLayoutToggle(bar: HTMLElement, container: HTMLElement): void {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'view-btn layout-btn';
    button.title = t.layout.list;
    button.setAttribute('aria-label', t.layout.list);
    button.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"></path></svg>';

    const show = (list: boolean) => {
        if (list) container.dataset.layout = 'list';
        else delete container.dataset.layout;
        button.setAttribute('aria-pressed', String(list));
    };
    let list = false;
    try { list = localStorage.getItem(LAYOUT_KEY) === 'list'; } catch { /* almacenamiento bloqueado */ }
    show(list);

    button.addEventListener('click', () => {
        list = !list;
        show(list);
        try { localStorage.setItem(LAYOUT_KEY, list ? 'list' : 'grid'); } catch { /* solo no se recuerda */ }
    });
    bar.append(button);
}
