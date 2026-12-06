import { DashboardIDB } from "../database/DAO/indexedDB/DashboardIDB.js";
import { debug } from "../env.js";
import DashboardItem from "../models/dashboardItem.js";
import { renderCharacters } from "../utils/renderer.js";
import { enableDragSort } from "../utils/dragSort.js";

const cardContainerID = 'character-card-container'

const dashboardDao = new DashboardIDB();

const characterCardContainer: HTMLDivElement = document.getElementById(cardContainerID) as HTMLDivElement



async function retrieveCharacters() {
    const items: DashboardItem[] = await dashboardDao.getAll();
    if (debug) {
        console.log("Dashboard items:");
        console.log(items);
    }

    renderCharacters(items, characterCardContainer)
}

enableDragSort(characterCardContainer, (id, newPosition) => dashboardDao.changePosition(id, newPosition))

retrieveCharacters()