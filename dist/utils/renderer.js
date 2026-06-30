import { CharacterCard } from "../components/characterCard/characterCard.js";
import { GroupCard } from "../components/groupCard/groupCard.js";
export function renderCharacters(items, parentDiv) {
    for (const item of items) {
        if (item.type === "character") {
            renderCharacter(item, parentDiv);
        }
        if (item.type === "group") {
            renderGroup(item, parentDiv);
        }
    }
}
function renderCharacter(item, parentDiv) {
    const card = new CharacterCard(item);
    parentDiv.appendChild(card.render());
}
function renderGroup(item, parentDiv) {
    const card = new GroupCard(item);
    parentDiv.appendChild(card.render());
}
