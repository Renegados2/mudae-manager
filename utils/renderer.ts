import { CharacterCard } from "../components/characterCard/characterCard.js";
import { GroupCard } from "../components/groupCard/groupCard.js";
import Character from "../models/character.js";
import DashboardItem from "../models/dashboardItem";
import Group from "../models/group.js";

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