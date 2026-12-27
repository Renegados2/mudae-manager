import { collectionHash, notifyDataChanged, onDataChanged, routeCollectionId } from "../../app/channels.js";
import { openCollection } from "../../app/collections.js";
import Collection, { initials } from "../../domain/collection.js";
import { t } from "../../i18n/index.js";
import { openCollectionDialog } from "../collectionDialog/collectionDialog.js";
import "./collectionRail.css";

/** Icono de una colección: su imagen o, si no tiene, las iniciales sobre su color. */
export function paintIcon(icon: HTMLElement, { name, color, image }: Pick<Collection, "name" | "color" | "image">): void {
    icon.replaceChildren();
    icon.style.background = image ? 'transparent' : color;
    if (image) {
        const img = document.createElement('img');
        img.src = image;
        img.alt = '';
        icon.append(img);
    } else {
        icon.textContent = initials(name);
    }
}

/**
 * Columna de colecciones, como la de servidores de Discord. Cada icono es un enlace a `#collection-<id>`: en el dashboard
 * abre esa colección y en la página de importar cambia a cuál se añade. También pone el nombre de la abierta, con su
 * botón de editar, en la cabecera de la barra lateral.
 */
export function mountCollectionRail(rail: HTMLElement | null): void {
    if (!rail) return;

    let current: Collection & { id: number } | undefined;
    let count = 0;
    let painted = '';

    const list = document.createElement('div');
    list.className = 'rail-list';
    const add = document.createElement('button');
    add.type = 'button';
    add.className = 'rail-icon rail-add';
    add.textContent = '+';
    add.title = t.collections.create;
    add.setAttribute('aria-label', t.collections.create);
    add.addEventListener('click', () => openCollectionDialog(null, false, (id) => {
        goTo(id);
        notifyDataChanged();
    }));
    rail.append(list, add);

    const edit = document.createElement('button');
    edit.type = 'button';
    edit.className = 'collection-edit';
    edit.textContent = '✎';
    edit.addEventListener('click', () => {
        if (current) openCollectionDialog(current, count > 1, goTo);
    });
    const brand = document.querySelector<HTMLElement>('.sidebar-brand');
    const brandName = brand?.querySelector<HTMLElement>('.brand-sub');
    brand?.append(edit);

    /** La entrada actual del historial pasa a decir su colección: si no, Atrás volvería a "la última abierta", que ya es otra. */
    function pinCurrent() {
        if (current && routeCollectionId() === null) history.replaceState(null, '', collectionHash(current.id));
    }

    function goTo(id: number) {
        pinCurrent();
        location.hash = collectionHash(id);
    }

    function renderItem(collection: Collection): HTMLAnchorElement {
        const link = document.createElement('a');
        link.className = 'rail-item';
        link.href = collectionHash(collection.id!);
        link.dataset.collectionId = String(collection.id);
        link.title = collection.name;
        link.setAttribute('aria-label', collection.name);
        link.addEventListener('click', (e) => {
            if (!e.ctrlKey && !e.metaKey && !e.shiftKey) pinCurrent();
        });
        const icon = document.createElement('span');
        icon.className = 'rail-icon';
        paintIcon(icon, collection);
        link.append(icon);
        return link;
    }

    async function refresh() {
        const open = await openCollection();
        current = open.current;
        count = open.collections.length;
        // Solo se vuelve a crear si algo cambió: así el icono pulsado no pierde el foco.
        const key = JSON.stringify(open.collections);
        if (key !== painted) {
            painted = key;
            list.replaceChildren(...open.collections.map(renderItem));
        }
        for (const link of list.querySelectorAll<HTMLElement>('.rail-item')) {
            const active = Number(link.dataset.collectionId) === current.id;
            link.classList.toggle('is-active', active);
            if (active) link.setAttribute('aria-current', 'true');
            else link.removeAttribute('aria-current');
        }
        if (brandName) {
            brandName.textContent = current.name;
            brandName.title = current.name;
        }
        edit.title = t.collections.edit(current.name);
        edit.setAttribute('aria-label', edit.title);
    }

    onDataChanged(refresh);
    window.addEventListener('hashchange', refresh);
    void refresh();
}
