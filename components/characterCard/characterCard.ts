import { DashboardIDB } from "../../database/DAO/indexedDB/DashboardIDB.js";
import Character from "../../models/character";

export class CharacterCard {
    private dashboardIDB = new DashboardIDB()

    private linkId = "characterCard"
    private character: Character;
    private onDeleteCallback?: (id: number) => void;


    constructor(character: Character) {
        this.character = character
        this.onDeleteCallback = (id) => { if (id != -1) this.dashboardIDB.delete(id) }
    }

    public render(): HTMLDivElement {
        const card: HTMLDivElement = document.createElement('div') as HTMLDivElement

        card.className = "character-card"
        card.id = 'char-' + this.character.id
        /* html */
        card.innerHTML = `
            <div class="char-card">
                <button class="delButton">Delete</button>
                <img src="${this.character.imgUrl}" alt="${this.character.name}" class=char-img>
                <div class="char-info">
                    <h3 class="char-name">${this.character.name}</h3>
                    <p>${this.character.kakera} <img src="/assets/kakera.webp" class="char-kakera"></p>
                </div>
            </div>
        `

        const deleteButton = card.querySelector('.delButton') as HTMLButtonElement;
        if (deleteButton) {
            deleteButton.addEventListener('click', () => {
                if (this.onDeleteCallback) {
                    this.onDeleteCallback(this.character.id ?? -1);
                    card.remove()
                }
            });
        }

        if (!document.getElementById(this.linkId)) {
            const link = document.createElement('link');
            link.id = this.linkId
            link.href = '.\\components\\characterCard\\characterCard.css';
            document.head.appendChild(link);
        }

        return card
    }


}