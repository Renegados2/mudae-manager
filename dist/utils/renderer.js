import { CharacterCard } from "../components/characterCard/characterCard.js";
export function renderCharacters(items, parentDiv) {
    for (const item of items) {
        if (item.type === "character") {
            const card = new CharacterCard(item);
            parentDiv.appendChild(card.render());
        }
        else if (item.type === "group") {
            const groupDiv = document.createElement('div');
            groupDiv.className = "group-card";
            groupDiv.id = 'group-' + item.name;
            const groupTitle = document.createElement('h2');
            groupTitle.textContent = item.name;
            groupDiv.appendChild(groupTitle);
            for (const char of item.characters) {
                const card = new CharacterCard(char);
                groupDiv.appendChild(card.render());
            }
            parentDiv.appendChild(groupDiv);
        }
    }
}
