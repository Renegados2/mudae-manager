import { DashboardIDB } from "../../database/DAO/indexedDB/DashboardIDB.js";
import Group from "../../models/group";
import { addStyle } from "../../utils/styleImport.js";

const stylePath = '.\\components\\groupCard\\groupCard.css'
const linkId = "groupCard"

export class GroupCard {
    private dashboardIDB = new DashboardIDB()
    private linkId = "groupCard"
    private group: Group;
    private onDeleteCallback?: (id: number) => void;

    constructor(group: Group) {
        this.group = group
        this.onDeleteCallback = (id) => { if (id != -1) this.dashboardIDB.deleteGroup(id) }
        addStyle(linkId, stylePath)
    }

    public render(): HTMLDivElement {
        const card: HTMLDivElement = document.createElement('div') as HTMLDivElement

        card.className = "group-card"
        card.id = 'group-' + this.group.id
        /* html */
        card.innerHTML = `
            <div class="group-card">
                <h1>${this.group.name}</h1>
                <button class="delButton">Delete</button>
                <div class="group-info">
                </div>
            </div>
        `

        const deleteButton = card.querySelector('.delButton') as HTMLButtonElement;

        card.addEventListener('click', (e) => {
            e.preventDefault()
            
        })

        deleteButton.addEventListener('click', (e) => {
            e.preventDefault()
            if (this.onDeleteCallback) {
                this.onDeleteCallback(this.group.id ?? -1);
                card.remove()
            }
        });


        return card
    }


}