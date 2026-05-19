import { getDatabase } from "../database/connection.js";
import { CharacterIDB } from "../database/DAO/indexedDB/CharacterIDB.js";
import { debug } from "../env.js";
import RawCharacter from "../models/rawCharacter.js";
import { parseRawInputCharacters } from "../utils/parsers.js";

const BUTTON_ID = "btnImport"
const TEXTAREA_ID = "rawCharacters"

var loading = true
var db: IDBDatabase

const importButton = document.getElementById(BUTTON_ID) as HTMLButtonElement;
const importData = document.getElementById(TEXTAREA_ID) as HTMLTextAreaElement;


async function importButtonClick() {
    if (debug) console.log("-----------------  Start import  -----------------");
    const characters: RawCharacter[] = await parseRawInputCharacters(importData.value)

    if (debug) console.log(characters);

    const characterIDB = new CharacterIDB()

    characterIDB.saveBulk(characters)

    if (debug) console.log("-----------------  Ended import  -----------------");
}

async function loadDatabase() {
    db = await getDatabase()
    if (db) loading = false
}

importButton.addEventListener('click', importButtonClick)

loadDatabase()