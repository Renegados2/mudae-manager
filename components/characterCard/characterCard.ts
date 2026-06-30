import { DashboardIDB } from "../../database/DAO/indexedDB/DashboardIDB.js";
import Character from "../../models/character";
import { addStyle } from "../../utils/styleImport.js";

const stylePath = '.\\components\\characterCard\\characterCard.css'
const linkId = "characterCard"

export class CharacterCard {
    private dashboardIDB = new DashboardIDB()

    private character: Character;
    private onDeleteCallback?: (id: number) => void;


    constructor(character: Character) {
        this.character = character
        this.onDeleteCallback = (id) => { if (id != -1) this.dashboardIDB.delete(id) }

        addStyle(linkId, stylePath)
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

        return card
    }


}