import { DashboardIDB } from "../../database/DAO/indexedDB/DashboardIDB.js";
import { addStyle } from "../../utils/styleImport.js";
const stylePath = '.\\components\\groupCard\\groupCard.css';
const linkId = "groupCard";
export class GroupCard {
    dashboardIDB = new DashboardIDB();
    linkId = "groupCard";
    group;
    onDeleteCallback;
    constructor(group) {
        this.group = group;
        this.onDeleteCallback = (id) => { if (id != -1)
            this.dashboardIDB.deleteGroup(id); };
        addStyle(linkId, stylePath);
    }
    render() {
        const card = document.createElement('div');
        card.className = "group-card";
        card.id = 'group-' + this.group.id;
        /* html */
        card.innerHTML = `
            <div class="group-card">
                <h1>${this.group.name}</h1>
                <button class="delButton">Delete</button>
                <div class="group-info">
                </div>
            </div>
        `;
        const deleteButton = card.querySelector('.delButton');
        card.addEventListener('click', (e) => {
            e.preventDefault();
        });
        deleteButton.addEventListener('click', (e) => {
            e.preventDefault();
            if (this.onDeleteCallback) {
                this.onDeleteCallback(this.group.id ?? -1);
                card.remove();
            }
        });
        return card;
    }
}
