import { DashboardIDB } from "../../database/DAO/indexedDB/DashboardIDB.js";
import { addStyle } from "../../utils/styleImport.js";
const stylePath = '.\\components\\characterCard\\characterCard.css';
const linkId = "characterCard";
export class CharacterCard {
    dashboardIDB = new DashboardIDB();
    character;
    onDeleteCallback;
    constructor(character) {
        this.character = character;
        this.onDeleteCallback = (id) => { if (id != -1)
            this.dashboardIDB.delete(id); };
        addStyle(linkId, stylePath);
    }
    render() {
        const card = document.createElement('div');
        card.className = "character-card";
        card.id = 'char-' + this.character.id;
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
        `;
        const deleteButton = card.querySelector('.delButton');
        if (deleteButton) {
            deleteButton.addEventListener('click', () => {
                if (this.onDeleteCallback) {
                    this.onDeleteCallback(this.character.id ?? -1);
                    card.remove();
                }
            });
        }
        return card;
    }
}
