import { debug } from "../../../env.js";
import { getDatabase } from "../../connection.js";
export class CharacterIDB {
    async saveBulk(characters) {
        if (characters.length === 0) {
            if (debug)
                console.log("DAO: No hay personajes para guardar.");
            return;
        }
        try {
            const db = await getDatabase();
            const transaction = db.transaction(["Character"], "readwrite");
            const store = transaction.objectStore("Character");
            const lastGlobalPos = await this.getLastGlobalPositionFromStore(store);
            let currentPosition = lastGlobalPos + 1;
            if (debug) {
                console.log(`DAO: Última posición en DB: ${lastGlobalPos}. Empezando en: ${currentPosition}`);
            }
            characters.forEach((rawChar) => {
                const characterToSave = {
                    name: rawChar.name,
                    kakera: rawChar.kakera,
                    imageUrl: rawChar.imageUrl,
                    group_id: null,
                    global_position: currentPosition,
                    group_position: null
                };
                store.add(characterToSave);
                currentPosition++;
            });
            return new Promise((resolve, reject) => {
                transaction.oncomplete = () => {
                    if (debug)
                        console.log("DAO: Guardado masivo completado con éxito.");
                    resolve();
                };
                transaction.onerror = (event) => {
                    const target = event.target;
                    console.error("DAO Error en la transacción:", target.error);
                    reject(target.error);
                };
            });
        }
        catch (error) {
            console.error("DAO Error crítico en saveBulk:", error);
            throw error;
        }
    }
    getLastGlobalPositionFromStore(store) {
        return new Promise((resolve) => {
            const request = store.openCursor(null, "prev");
            request.onsuccess = (event) => {
                const target = event.target;
                const cursor = target.result;
                if (cursor) {
                    const lastCharacter = cursor.value;
                    resolve(lastCharacter.global_position ?? lastCharacter.id ?? 0);
                }
                else {
                    resolve(0);
                }
            };
            request.onerror = () => resolve(0);
        });
    }
}
