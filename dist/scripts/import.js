import { getDatabase } from "../database/connection.js";
import { DashboardIDB } from "../database/DAO/indexedDB/DashboardIDB.js";
import { debug } from "../env.js";
import { parseRawInputCharacters } from "../utils/parsers.js";
const BUTTON_ID = "btnImport";
const TEXTAREA_ID = "rawCharacters";
var loading = true;
var db;
const importButton = document.getElementById(BUTTON_ID);
const importData = document.getElementById(TEXTAREA_ID);
async function importButtonClick() {
    if (debug)
        console.log("-----------------  Start import  -----------------");
    const characters = await parseRawInputCharacters(importData.value);
    if (debug)
        console.log(characters);
    const dashboardItems = characters.map(char => ({
        ...char,
        type: "character"
    }));
    const dashboardDao = new DashboardIDB();
    await dashboardDao.saveBulk(dashboardItems);
    if (debug)
        console.log("-----------------  Ended import  -----------------");
}
async function loadDatabase() {
    db = await getDatabase();
    if (db)
        loading = false;
}
importButton.addEventListener('click', importButtonClick);
loadDatabase();
