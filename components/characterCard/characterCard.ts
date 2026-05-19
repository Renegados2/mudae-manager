import Character from "../../models/character";

export class CharacterCard {
    private linkId = "characterCard"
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
            <div class="char-card">
                <img src="${this.character.imageUrl}" alt="${this.character.name}" class=char-img>
                <div class="char-info">
                    <h3 class="char-name">${this.character.name}</h3>
                    <p>${this.character.kakera} <img src="/assets/kakera.webp" class="char-kakera"></p>
                </div>
            </div>
        `

        
        if (!document.getElementById(this.linkId)) {
            const link = document.createElement('link');
            link.id = this.linkId
            link.href = '.\\components\\characterCard\\characterCard.css';
            document.head.appendChild(link);
        }

        return card
    }


}