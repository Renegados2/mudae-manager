import { DashboardIDB } from "../database/DAO/indexedDB/DashboardIDB.js";
import { debug } from "../env.js";
import { renderCharacters } from "../utils/renderer.js";
import { enableDragSort } from "../utils/dragSort.js";
import { mountSortCommandButton } from "../components/sortCommandDialog/sortCommandDialog.js";
const cardContainerID = 'character-card-container';
const dashboardDao = new DashboardIDB();
const characterCardContainer = document.getElementById(cardContainerID);
async function retrieveCharacters() {
    const items = await dashboardDao.getAll();
    if (debug) {
        console.log("Dashboard items:");
        console.log(items);
    }
    renderCharacters(items, characterCardContainer);
}
enableDragSort(characterCardContainer, (id, newPosition) => dashboardDao.changePosition(id, newPosition));
mountSortCommandButton(document.querySelector('.content-header'), () => dashboardDao.getAll());
retrieveCharacters();
