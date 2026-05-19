import { CharacterCard } from "../components/characterCard/characterCard.js";
export function renderCharacters(items, parentDiv) {
    for (const item of items) {
        const card = new CharacterCard(item);
        parentDiv.appendChild(card.render());
    }
}
