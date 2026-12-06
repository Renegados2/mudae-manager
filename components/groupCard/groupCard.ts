import { DashboardIDB } from "../../database/DAO/indexedDB/DashboardIDB.js";
import Group from "../../models/group";
import { addStyle } from "../../utils/styleImport.js";

const stylePath = './components/groupCard/groupCard.css';
const linkId = "groupCard";

export class GroupCard {
    private dashboardIDB = new DashboardIDB()
    private group: Group;
    private onDeleteCallback?: (id: number) => void;

    constructor(group: Group) {
        this.group = group
        this.onDeleteCallback = (id) => { if (id != -1) this.dashboardIDB.deleteGroup(id) }
        addStyle(linkId, stylePath)
    }

    public render(): HTMLDivElement {
        const card: HTMLDivElement = document.createElement('div') as HTMLDivElement
        const count = this.group.characters?.length ?? 0

        card.className = "group-card"
        card.id = 'group-' + this.group.id
        if (this.group.id !== undefined) {
            card.dataset.itemId = String(this.group.id)
            card.dataset.itemType = "group"
        }
        /* html */
        card.innerHTML = `
            <div class="group-card-shell">
                <div class="group-header">
                    <div>
                        <h2 class="group-title">${this.group.name}</h2>
                        <p class="group-meta">${count} character${count === 1 ? '' : 's'}</p>
                    </div>
                    <button class="delButton" type="button" aria-label="Delete group ${this.group.name}">Delete</button>
                </div>
                <div class="group-info">
                </div>
            </div>
        `

        const deleteButton = card.querySelector('.delButton') as HTMLButtonElement;

        deleteButton.addEventListener('click', (e) => {
            e.preventDefault()
            e.stopPropagation()
            if (this.onDeleteCallback) {
                this.onDeleteCallback(this.group.id ?? -1);
                card.remove()
            }
        });


        return card
    }


}