import { debug } from "../../../env.js";
import { getDatabase } from "../../connection.js";
import Character from "../../../models/character";
import RawCharacter from "../../../models/rawCharacter";
import { CharacterDAO } from "../interfaces/CharacterDAO";

export class CharacterIDB implements CharacterDAO {


    public async saveBulk(characters: RawCharacter[]): Promise<void> {
        if (characters.length === 0) {
            if (debug) console.log("DAO: No hay personajes para guardar.");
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
                const characterToSave: Character = {
                    name: rawChar.name,
                    kakera: rawChar.kakera,
                    imageBlob: rawChar.imageBlob,
                    group_id: null,
                    global_position: currentPosition,
                    group_position: null
                };

                store.add(characterToSave);
                currentPosition++;
            });

            return new Promise((resolve, reject) => {
                transaction.oncomplete = () => {
                    if (debug) console.log("DAO: Guardado masivo completado con éxito.");
                    resolve();
                };
                transaction.onerror = (event) => {
                    const target = event.target as IDBTransaction;
                    console.error("DAO Error en la transacción:", target.error);
                    reject(target.error);
                };
            });

        } catch (error) {
            console.error("DAO Error crítico en saveBulk:", error);
            throw error;
        }
    }

    public async getAll(): Promise<Character[]> {
        try {
            const db = await getDatabase();
            const transaction = db.transaction(["Character"], "readonly");
            const store = transaction.objectStore("Character");
            
            return new Promise((resolve, reject) => {
                const request = store.getAll();
                request.onsuccess = () => resolve(request.result as Character[]);
                request.onerror = () => reject(request.error);
            });
        } catch (error) {
            console.error("DAO Error en CharacterIDB.getAll:", error);
            throw error;
        }
    }


    public async getById(id: number): Promise<Character | null> {
        try {
            const db = await getDatabase();
            const transaction = db.transaction(["Character"], "readonly");
            const store = transaction.objectStore("Character");
            
            return new Promise((resolve, reject) => {
                const request = store.get(id);
                request.onsuccess = () => {
                    const result = request.result;
                    resolve(result ? (result as Character) : null);
                };
                request.onerror = () => reject(request.error);
            });
        } catch (error) {
            console.error(`DAO Error en CharacterIDB.getById(${id}):`, error);
            throw error;
        }
    }
    

    private getLastGlobalPositionFromStore(store: IDBObjectStore): Promise<number> {
        return new Promise((resolve) => {
            const request = store.openCursor(null, "prev");

            request.onsuccess = (event) => {
                const target = event.target as IDBRequest<IDBCursorWithValue | null>;
                const cursor = target.result;

                if (cursor) {
                    const lastCharacter = cursor.value;
                    resolve(lastCharacter.global_position ?? lastCharacter.id ?? 0);
                } else {
                    resolve(0); 
                }
            };

            request.onerror = () => resolve(0);
        });
    }

}