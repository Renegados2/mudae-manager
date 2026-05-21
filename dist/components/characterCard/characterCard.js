import { DashboardIDB } from "../../database/DAO/indexedDB/DashboardIDB.js";
export class CharacterCard {
    dashboardIDB = new DashboardIDB();
    linkId = "characterCard";
    character;
    onDeleteCallback;
    constructor(character) {
        this.character = character;
        this.onDeleteCallback = (id) => { if (id != -1)
            this.dashboardIDB.delete(id); };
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
        if (!document.getElementById(this.linkId)) {
            const link = document.createElement('link');
            link.id = this.linkId;
            link.href = '.\\components\\characterCard\\characterCard.css';
            document.head.appendChild(link);
        }
        return card;
    }
}
