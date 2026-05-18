import Character from "../../models/character";

export class CharacterCard {
    private character: Character;

    constructor(character: Character) {
        this.character = character
    }

    public render(): HTMLDivElement {
        const card: HTMLDivElement = document.createElement('div') as HTMLDivElement

        card.className = "character-card"
        card.id = 'char-' + this.character.id

        /* html */
        card.innerHTML = `
            <img src="${this.character.imageUrl}" alt="${this.character.name}" class=char-img>
            <div class="char-info">
                <h3 class="char-name">${this.character.name}</h3>
                <p>${this.character.kakera} <img src="/assets/kakera.webp" class="char-kakera"></p>
            </div>
        `

        return card
    }
}