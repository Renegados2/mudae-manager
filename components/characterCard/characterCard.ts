import { DashboardIDB } from "../../database/DAO/indexedDB/DashboardIDB.js";
import Character from "../../models/character";
import { addStyle } from "../../utils/styleImport.js";

const stylePath = './components/characterCard/characterCard.css';
const linkId = "characterCard";

export class CharacterCard {
    private dashboardIDB = new DashboardIDB()

    private character: Character;
    private onDeleteCallback?: (id: number) => void | Promise<void>;


    constructor(character: Character, options: { onDelete?: (id: number) => void | Promise<void> } = {}) {
        this.character = character
        this.onDeleteCallback = options.onDelete ?? ((id) => { if (id != -1) this.dashboardIDB.delete(id) })

        addStyle(linkId, stylePath)
    }

    public render(): HTMLDivElement {
        const card: HTMLDivElement = document.createElement('div') as HTMLDivElement

        card.className = "character-card"
        card.id = 'char-' + this.character.id
        card.dataset.search = this.character.name
        if (this.character.id !== undefined) {
            card.dataset.itemId = String(this.character.id)
            card.dataset.itemType = "character"
        }
        card.dataset.itemName = this.character.name
        card.setAttribute('aria-label', `${this.character.name}, ${this.character.kakera} kakera`)
        /* html */
        card.innerHTML = `
            <div class="char-card">
                <button class="delButton" type="button" tabindex="-1" aria-label="Delete ${this.character.name}">Delete</button>
                <img src="${this.character.imgUrl}" alt="${this.character.name}" class="char-img" loading="lazy">
                <div class="char-info">
                    <h3 class="char-name">${this.character.name}</h3>
                    <p class="char-meta"><span class="char-kakera-value">${this.character.kakera}</span> <img src="/assets/kakera.webp" alt="Kakera" class="char-kakera"></p>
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

        return card
    }


}