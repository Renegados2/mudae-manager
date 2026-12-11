import { DashboardIDB } from "../../database/DAO/indexedDB/DashboardIDB.js";
import Group from "../../models/group";
import { channelHash, currentChannelId, notifyDataChanged, onDataChanged } from "../../utils/channels.js";
import { CHARACTER_MIME, DragPayload } from "../../utils/dragSort.js";
import { moveCharacter } from "../../utils/moveCharacter.js";
import { plural } from "../../utils/stats.js";
import { addStyle } from "../../utils/styleImport.js";

const stylePath = './components/sidebarChannels/sidebarChannels.css';
const linkId = "sidebarChannels";

/**
 * Lista de categorías como canales de Discord (`# nombre`) dentro de la navegación lateral.
 * - "+" crea una categoría.
 * - Soltar un personaje sobre un canal lo mueve a esa categoría.
 * - Soltar un personaje de una categoría sobre "Characters" lo devuelve al dashboard global.
 */
export function mountChannelList(nav: HTMLElement | null): void {
    if (!nav) return;
    addStyle(linkId, stylePath);

    const dao = new DashboardIDB();
    const onIndex = document.getElementById('character-card-container') !== null;
    const home = nav.querySelector<HTMLAnchorElement>('a.nav-item[href="index.html"]');

    const section = document.createElement('div');
    section.className = 'channel-section';
    const head = document.createElement('div');
    head.className = 'channel-section-head';
    const heading = document.createElement('p');
    heading.className = 'nav-section';
    heading.textContent = 'Categories';
    const add = document.createElement('button');
    add.type = 'button';
    add.className = 'channel-add';
    add.textContent = '+';
    add.title = 'Create category';
    add.setAttribute('aria-label', 'Create category');
    head.append(heading, add);
    const list = document.createElement('div');
    list.className = 'channel-list';
    section.append(head, list);
    nav.appendChild(section);

    // ---- soltar personajes
    const acceptsCharacter = (e: DragEvent) => Array.from(e.dataTransfer?.types ?? []).includes(CHARACTER_MIME);

    function makeDropTarget(el: HTMLElement, onDrop: (payload: DragPayload) => Promise<void>) {
        el.addEventListener('dragover', (e) => {
            if (!acceptsCharacter(e)) return;
            e.preventDefault();
            if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
            el.classList.add('is-drop-target');
        });
        el.addEventListener('dragleave', (e) => {
            const to = e.relatedTarget;
            if (!(to instanceof Node) || !el.contains(to)) el.classList.remove('is-drop-target');
        });
        el.addEventListener('drop', async (e) => {
            el.classList.remove('is-drop-target');
            if (!acceptsCharacter(e)) return;
            e.preventDefault();
            try {
                const payload = JSON.parse(e.dataTransfer!.getData(CHARACTER_MIME)) as DragPayload;
                await onDrop(payload);
            } catch (err) {
                console.error("sidebarChannels: no se pudo mover el personaje:", err);
            }
            notifyDataChanged();
        });
    }

    if (home) {
        makeDropTarget(home, async (p) => {
            await moveCharacter(dao, p.id, p.groupId, null);
        });
        if (onIndex) {
            home.addEventListener('click', (e) => {
                e.preventDefault();
                if (location.hash) location.hash = '';
            });
        }
    }

    // ---- lista de canales
    function renderChannel(group: Group): HTMLAnchorElement {
        const link = document.createElement('a');
        link.className = 'nav-item channel-item';
        link.href = (onIndex ? '' : 'index.html') + channelHash(group.id!);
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
        counter.setAttribute('aria-hidden', 'true');
        link.setAttribute('aria-label', `${group.name}, ${plural(characters, 'character')}`);
        link.append(hash, name, counter);

        makeDropTarget(link, async (p) => {
            await moveCharacter(dao, p.id, p.groupId, group.id!);
        });
        return link;
    }

    function updateActive() {
        const active = currentChannelId();
        list.querySelectorAll<HTMLElement>('.channel-item').forEach((el) => {
            el.classList.toggle('is-active', Number(el.dataset.channelId) === active);
        });
        if (onIndex && home) home.classList.toggle('is-active', active === null);
    }

    async function refresh() {
        const items = await dao.getAll();
        const groups = items.filter((i): i is Group => i.type === 'group');
        list.replaceChildren(...groups.map(renderChannel));
        updateActive();
    }

    // ---- crear categoría
    function startCreate() {
        if (section.querySelector('.channel-new')) return;

        const row = document.createElement('div');
        row.className = 'channel-new';
        const hash = document.createElement('span');
        hash.className = 'channel-hash';
        hash.textContent = '#';
        const input = document.createElement('input');
        input.className = 'channel-input';
        input.type = 'text';
        input.maxLength = 60;
        input.placeholder = 'new-category';
        input.setAttribute('aria-label', 'Category name');
        row.append(hash, input);
        list.after(row);
        input.focus();

        const cancel = () => row.remove();

        input.addEventListener('input', () => { input.classList.remove('is-invalid'); input.title = ''; });
        input.addEventListener('keydown', async (e) => {
            if (e.key === 'Escape') return cancel();
            if (e.key !== 'Enter') return;
            e.preventDefault();

            const name = input.value.trim();
            if (!name) return cancel();
            try {
                const id = await dao.createGroup(name);
                row.remove();
                notifyDataChanged();
                if (onIndex) location.hash = channelHash(id);
                else location.href = 'index.html' + channelHash(id);
            } catch (err) {
                input.classList.add('is-invalid');
                input.title = err instanceof Error ? err.message : String(err);
            }
        });
        input.addEventListener('blur', cancel);
    }
    add.addEventListener('click', startCreate);

    onDataChanged(refresh);
    window.addEventListener('hashchange', updateActive);
    refresh();
}
