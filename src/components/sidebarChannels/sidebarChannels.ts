import { createCategory, moveToCategory } from "../../app/actions.js";
import { openCollection, openItems } from "../../app/collections.js";
import Group from "../../domain/group.js";
import { channelHash, collectionHash, currentChannelId, onDataChanged } from "../../app/channels.js";
import { DRAG_DROP_EVENT, DRAG_END_EVENT, DRAG_MOVE_EVENT, DragDetail, DropDetail } from "../../grid/dragSort.js";
import { containsPoint } from "../../grid/dropZone.js";
import { home, t } from "../../i18n/index.js";
import "./sidebarChannels.css";

/**
 * Lista de categorías como canales de Discord (`# nombre`) dentro de la navegación lateral.
 * - "+" crea una categoría.
 * - Soltar un personaje sobre un canal lo mueve a esa categoría.
 * - Soltar un personaje de una categoría sobre "Characters" lo devuelve al dashboard global.
 *   El arrastre es de la cuadrícula (utils/dragSort.ts): aquí solo se escuchan sus eventos y se mira qué enlace
 *   queda bajo el puntero por su rectángulo (si la barra está oculta, ninguno: el arrastre sigue en la cuadrícula).
 * Devuelve una función que vuelve a leer la lista.
 */
export function mountChannelList(nav: HTMLElement | null): () => void {
    if (!nav) return () => {};

    const onIndex = document.getElementById('character-card-container') !== null;
    const homeLink = nav.querySelector<HTMLAnchorElement>(`a.nav-item[href="${home}"]`);

    const section = document.createElement('div');
    section.className = 'channel-section';
    const head = document.createElement('div');
    head.className = 'channel-section-head';
    const heading = document.createElement('p');
    heading.className = 'nav-section';
    heading.textContent = t.category.heading;
    const add = document.createElement('button');
    add.type = 'button';
    add.className = 'channel-add';
    add.textContent = '+';
    add.title = t.category.create;
    add.setAttribute('aria-label', t.category.create);
    head.append(heading, add);
    const list = document.createElement('div');
    list.className = 'channel-list';
    section.append(head, list);
    nav.appendChild(section);

    // ---- soltar personajes (eventos del arrastre de la cuadrícula)
    /** Id de categoría de un enlace; null = "Characters" (dashboard global). */
    const targetOf = (link: HTMLAnchorElement): number | null => link === homeLink ? null : Number(link.dataset.channelId);

    /** Enlace (canal o "Characters") donde soltar el personaje, o null si no hay ninguno válido bajo el puntero. */
    function dropLinkAt(d: DragDetail): HTMLAnchorElement | null {
        if (d.itemType !== 'character') return null; // una categoría no se suelta sobre un canal
        if (!containsPoint(nav!.getBoundingClientRect(), d.x, d.y)) return null; // casi siempre: el puntero está en la cuadrícula
        const links = [...list.querySelectorAll<HTMLAnchorElement>('.channel-item'), ...(homeLink ? [homeLink] : [])];
        const link = links.find((l) => {
            const r = l.getBoundingClientRect();
            return r.width > 0 && r.height > 0 && containsPoint(r, d.x, d.y);
        });
        // Mismo origen y destino: nada que hacer.
        return link && targetOf(link) !== d.groupId ? link : null;
    }

    let hovered: HTMLAnchorElement | null = null;
    function setHovered(link: HTMLAnchorElement | null) {
        if (link === hovered) return;
        if (hovered) {
            hovered.classList.remove('is-drop-target');
            const count = hovered.querySelector<HTMLElement>('.channel-count');
            if (count?.dataset.count) count.textContent = Number(count.dataset.count).toLocaleString();
        }
        hovered = link;
        if (link) {
            link.classList.add('is-drop-target');
            // El contador sube +1 mientras el personaje está encima (vista previa de cómo quedará).
            const count = link.querySelector<HTMLElement>('.channel-count');
            if (count?.dataset.count) count.textContent = (Number(count.dataset.count) + 1).toLocaleString();
        }
    }

    document.addEventListener(DRAG_MOVE_EVENT, (e) => {
        const d = (e as CustomEvent<DragDetail>).detail;
        section.classList.toggle('is-drag-active', d.itemType === 'character');
        setHovered(dropLinkAt(d));
    });
    document.addEventListener(DRAG_END_EVENT, () => {
        section.classList.remove('is-drag-active');
        setHovered(null);
    });
    document.addEventListener(DRAG_DROP_EVENT, (e) => {
        const d = (e as CustomEvent<DropDetail>).detail;
        const link = dropLinkAt(d);
        if (!link) return;
        e.preventDefault(); // atendido: la cuadrícula no reordena
        void moveToCategory([d.id], d.groupId, targetOf(link));
    });

    if (homeLink && onIndex) {
        homeLink.addEventListener('click', (e) => {
            if (e.ctrlKey || e.metaKey || e.shiftKey) return; // abrir en otra pestaña
            e.preventDefault();
            if (currentChannelId() !== null && collectionId !== undefined) location.hash = collectionHash(collectionId);
        });
    }

    // ---- lista de canales
    function renderChannel(group: Group): HTMLAnchorElement {
        const link = document.createElement('a');
        link.className = 'nav-item channel-item';
        link.href = (onIndex ? '' : home) + channelHash(group.collectionId!, group.id!);
        link.dataset.channelId = String(group.id);
        link.title = group.name;

        const hash = document.createElement('span');
        hash.className = 'channel-hash';
        hash.textContent = '#';
        const name = document.createElement('span');
        name.className = 'channel-name';
        name.textContent = group.name;
        // Contador discreto; el lector de pantalla lo oye en la etiqueta del enlace ("nombre, 3 characters").
        const characters = group.characters?.length ?? 0;
        const counter = document.createElement('span');
        counter.className = 'channel-count';
        counter.textContent = characters.toLocaleString();
        counter.dataset.count = String(characters);
        counter.setAttribute('aria-hidden', 'true');
        link.setAttribute('aria-label', t.category.linkLabel(group.name, characters));
        link.append(hash, name, counter);
        return link;
    }

    function updateActive() {
        const active = currentChannelId();
        list.querySelectorAll<HTMLElement>('.channel-item').forEach((el) => {
            el.classList.toggle('is-active', Number(el.dataset.channelId) === active);
        });
        if (onIndex && homeLink) homeLink.classList.toggle('is-active', active === null);
    }

    /** Colección cuyas categorías están pintadas. */
    let collectionId: number | undefined;
    let refreshToken = 0;

    async function refresh() {
        const token = ++refreshToken;
        const { current } = await openCollection();
        const items = await openItems();
        if (token !== refreshToken) return; // ya hay otra lectura más nueva
        collectionId = current.id;
        const groups = items.filter((i): i is Group => i.type === 'group');
        list.replaceChildren(...groups.map(renderChannel));
        updateActive();
    }

    // ---- crear categoría
    function startCreate() {
        const open = section.querySelector<HTMLInputElement>('.channel-input');
        if (open) { open.focus(); return; }

        const row = document.createElement('div');
        row.className = 'channel-new';
        const hash = document.createElement('span');
        hash.className = 'channel-hash';
        hash.textContent = '#';
        const input = document.createElement('input');
        input.className = 'channel-input';
        input.type = 'text';
        input.maxLength = 60;
        input.enterKeyHint = 'done'; // si no, el teclado del móvil pone "Siguiente", que salta de campo sin mandar Enter
        input.placeholder = t.category.placeholder;
        input.setAttribute('aria-label', t.category.name);
        // Debajo del campo y no en un aviso: en el móvil, el menú lateral abierto lo taparía.
        const error = document.createElement('p');
        error.className = 'channel-error';
        error.setAttribute('role', 'alert');
        row.append(hash, input, error);
        list.after(row);
        input.focus();

        // Quitar la fila le quita el foco al campo: sin soltar antes el `blur`, se borraría dos veces y fallaría.
        // Con un nombre escrito no se quita sola: se perdería sin avisar.
        const onBlur = () => { if (!input.value.trim()) cancel(); };
        const cancel = () => {
            input.removeEventListener('blur', onBlur);
            row.remove();
        };

        input.addEventListener('input', () => { input.classList.remove('is-invalid'); error.textContent = ''; });
        input.addEventListener('keydown', async (e) => {
            if (e.key === 'Escape') {
                e.preventDefault(); // que no cierre también el menú del móvil
                return cancel();
            }
            if (e.key !== 'Enter') return;
            e.preventDefault();

            const name = input.value.trim();
            if (!name) return cancel();
            try {
                const group = await createCategory(name);
                const hash = channelHash(group.collectionId!, group.id!);
                cancel();
                if (onIndex) location.hash = hash;
                else location.href = home + hash;
            } catch (err) {
                input.classList.add('is-invalid');
                error.textContent = t.category.createFailed;
                console.error("sidebarChannels: no se pudo crear la categoría:", err);
            }
        });
        input.addEventListener('blur', onBlur);
    }
    add.addEventListener('click', startCreate);

    onDataChanged(refresh);
    window.addEventListener('hashchange', async () => {
        updateActive();
        // Solo se repinta al cambiar de colección: así el enlace pulsado no pierde el foco.
        if ((await openCollection()).current.id !== collectionId) void refresh();
    });
    void refresh();
    return () => { void refresh(); };
}
