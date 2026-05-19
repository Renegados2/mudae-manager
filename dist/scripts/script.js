import { CharacterIDB } from "../database/DAO/indexedDB/CharacterIDB.js";
import { GroupIDB } from "../database/DAO/indexedDB/GroupIDB.js";
import { debug } from "../env.js";
import { renderCharacters } from "../utils/renderer.js";
const cardContainerID = 'character-card-container';
const characterDao = new CharacterIDB();
const groupDao = new GroupIDB();
const characterCardContainer = document.getElementById(cardContainerID);
var characters;
async function retrieveCharacters() {
    const allChars = await characterDao.getAll();
    if (debug) {
        console.log("allChars");
        console.log(allChars);
    }
    characters = allChars;
    renderCharacters(characters, characterCardContainer);
}
retrieveCharacters();
