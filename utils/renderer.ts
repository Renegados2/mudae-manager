import { CharacterCard } from "../components/characterCard/characterCard.js";
import { GroupCard } from "../components/groupCard/groupCard.js";
import Character from "../models/character.js";
import DashboardItem from "../models/dashboardItem";
import Group from "../models/group.js";
import { addStyle } from "./styleImport.js";

// Se carga ya al importar el módulo: así los esqueletos nunca se pintan sin estilo.
addStyle("gridStates", "./styles/gridStates.css");

/** Cuántas tarjetas esqueleto se pintan mientras se carga (fijo: no depende del tamaño de la colección). */
export const SKELETON_COUNT = 12;

export function renderCharacters(items: DashboardItem[], parentDiv: HTMLDivElement) {
    for (const item of items) {
        if (item.type === "character") {
            renderCharacter(item, parentDiv)
        }

        if (item.type === "group") {
            renderGroup(item, parentDiv)
        }
    }
}

export function renderGroupCharacters(
    group: Group,
    parentDiv: HTMLDivElement,
    onDelete: (characterId: number) => void | Promise<void>
) {
    for (const character of group.characters ?? []) {
        parentDiv.appendChild(new CharacterCard(character, { onDelete }).render());
    }
}

function renderCharacter(item: Character, parentDiv: HTMLDivElement) {
    const card = new CharacterCard(item);
    parentDiv.appendChild(card.render());
}

function renderGroup(item: Group, parentDiv: HTMLDivElement) {
    const card = new GroupCard(item)

    parentDiv.appendChild(card.render());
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
    title.textContent = 'No characters yet'

    const text = document.createElement('p')
    text.className = 'grid-empty-text'
    const link = document.createElement('a')
    link.className = 'grid-empty-link'
    link.href = 'import.html'
    link.textContent = 'Import your $mmiks list'
    text.append(link, ' to start building your collection.')

    box.append(title, text)
    parentDiv.replaceChildren(box)
}
