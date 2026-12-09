import { getDatabase } from "../database/connection.js";
import { DashboardIDB } from "../database/DAO/indexedDB/DashboardIDB.js";
import { debug } from "../env.js";
import Character from "../models/character.js";
import DashboardItem from "../models/dashboardItem.js";
import { parseRawInputCharacters } from "../utils/parsers.js";
import { mountChannelList } from "../components/sidebarChannels/sidebarChannels.js";

const BUTTON_ID = "btnImport"
const TEXTAREA_ID = "rawCharacters"

var loading = true
var db: IDBDatabase

const importButton = document.getElementById(BUTTON_ID) as HTMLButtonElement;
const importData = document.getElementById(TEXTAREA_ID) as HTMLTextAreaElement;


async function importButtonClick() {
    if (debug) console.log("-----------------  Start import  -----------------");
    const characters: Character[] = await parseRawInputCharacters(importData.value)

    if (debug) console.log(characters);

    const dashboardItems: DashboardItem[] = characters.map(char => ({
        ...char,
        type: "character" as const
    }));

    const dashboardDao = new DashboardIDB()
    await dashboardDao.saveBulk(dashboardItems)

    if (debug) console.log("-----------------  Ended import  -----------------");
}

async function loadDatabase() {
    db = await getDatabase()
    if (db) loading = false
}

importButton.addEventListener('click', importButtonClick)

mountChannelList(document.querySelector<HTMLElement>('.sidebar-nav'))

loadDatabase()