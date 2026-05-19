import { CharacterCard } from "../components/characterCard/characterCard.js";
import Character from "../models/character";

export function renderCharacters(items: Character[], parentDiv: HTMLDivElement) {
    for(const item of items) {
        const card = new CharacterCard(item)
        parentDiv.appendChild(card.render())
    }
}
