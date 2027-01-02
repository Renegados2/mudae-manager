import { CharacterCard } from "../components/characterCard/characterCard.js";
import { GroupCard } from "../components/groupCard/groupCard.js";
import Character from "../domain/character.js";
import DashboardItem from "../domain/dashboardItem.js";
import Group from "../domain/group.js";
import { home, t } from "../i18n/index.js";
import "./gridStates.css";

/** Cuántas tarjetas esqueleto se pintan mientras se carga (fijo: no depende del tamaño de la colección). */
export const SKELETON_COUNT = 12;

type CardItem = Character | DashboardItem

/** Lo que se ve de cada card pintada. Si no cambia, la card se reutiliza. */
const paintedContent = new WeakMap<Element, string>()

function visibleContent(item: CardItem): string {
    const fields = (c: Character) => [c.name, c.kakera, c.imgUrl, c.note]
    return JSON.stringify("characters" in item ? [item.name, item.characters.map(fields)] : fields(item))
}

/**
 * Deja en el contenedor una card por item, en orden, tocando solo lo que cambia: las cards iguales se quedan como están
 * (con su imagen y su foco) y mover una sola card mueve un solo nodo. Al cambiar de vista hay que vaciar antes el contenedor.
 */
export function renderCards(items: readonly CardItem[], container: HTMLElement, onDelete: (item: Character | Group) => void) {
    const painted = new Map(Array.from(container.children, card => [(card as HTMLElement).dataset.itemId, card]))
    const cards = items.map(item => {
        const content = visibleContent(item)
        const old = painted.get(String(item.id))
        if (old && paintedContent.get(old) === content) return old
        const card = ("characters" in item ? new GroupCard(item, { onDelete }) : new CharacterCard(item, { onDelete })).render()
        paintedContent.set(card, content)
        return card
    })

    const kept = new Set<Element>(cards)
    for (const child of Array.from(container.children)) {
        if (!kept.has(child)) child.remove()
    }
    let next = container.firstElementChild
    for (const card of cards) {
        // La que estorba es la que se ha movido hacia abajo: se salta, y se colocará cuando le toque.
        if (next !== card && next?.nextElementSibling === card) next = card
        if (next === card) next = card.nextElementSibling
        else container.insertBefore(card, next)
    }
}

/**
 * Tarjetas de carga con la misma forma que las reales. Son decorativas: `aria-hidden` y sin `data-item-id`,
 * así que el drag & drop, el teclado y la búsqueda no las ven.
 */
export function renderSkeletons(parentDiv: HTMLElement, count = SKELETON_COUNT) {
    const cards: HTMLElement[] = []
    for (let i = 0; i < count; i++) {
        const card = document.createElement('div')
        card.className = 'skeleton-card'
        card.setAttribute('aria-hidden', 'true')

        const img = document.createElement('div')
        img.className = 'skeleton-img'
        const info = document.createElement('div')
        info.className = 'skeleton-info'
        const name = document.createElement('div')
        name.className = 'skeleton-name'
        const meta = document.createElement('div')
        meta.className = 'skeleton-meta'
        info.append(name, meta)

        card.append(img, info)
        cards.push(card)
    }
    parentDiv.replaceChildren(...cards)
}

/** Mensaje del dashboard sin personajes ni categorías, con enlace a la página de importar. */
export function renderEmptyState(parentDiv: HTMLElement) {
    const box = document.createElement('div')
    box.className = 'grid-empty'

    const title = document.createElement('p')
    title.className = 'grid-empty-title'
    title.textContent = t.collection.emptyTitle

    const text = document.createElement('p')
    text.className = 'grid-empty-text'
    const link = document.createElement('a')
    link.className = 'grid-empty-link'
    link.href = `${home}import`
    link.textContent = t.collection.emptyLink
    text.append(link, t.collection.emptyText)

    box.append(title, text)
    parentDiv.replaceChildren(box)
}
