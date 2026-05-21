import { DashboardIDB } from "../database/DAO/indexedDB/DashboardIDB.js";
import { debug } from "../env.js";
import { renderCharacters } from "../utils/renderer.js";
const cardContainerID = 'character-card-container';
const dashboardDao = new DashboardIDB();
const characterCardContainer = document.getElementById(cardContainerID);
const PLACEHOLDER_IMG = "https://images.weserv.nl/?url=i.imgur.com/fR1XGEW.jpeg";
async function retrieveCharacters() {
    const items = await dashboardDao.getAll();
    if (debug) {
        console.log("Dashboard items:");
        console.log(items);
    }
    renderCharacters(items, characterCardContainer);
}
retrieveCharacters();
