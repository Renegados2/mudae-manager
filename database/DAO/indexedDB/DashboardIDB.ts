import { debug } from "../../../env.js";
import { getDatabase } from "../../connection.js";
import DashboardItem from "../../../models/dashboardItem";
import Character from "../../../models/character";
import Group from "../../../models/group";
import { DashboardDAO } from "../interfaces/DashboardDAO";

export class DashboardIDB implements DashboardDAO {

    public async saveBulk(items: DashboardItem[]): Promise<number> {
        if (items.length === 0) {
            if (debug) console.log("DashboardDAO: No hay elementos para guardar.");
            return 0;
        }

        try {
            // Los personajes que ya están dentro de una categoría también cuentan como existentes.
            const existingNames = new Set<string>();
            for (const existing of await this.getAll()) {
                existingNames.add(existing.name);
                if (existing.type === "group") {
                    for (const c of existing.characters ?? []) existingNames.add(c.name);
                }
            }

            const newItems = items.filter(item => !existingNames.has(item.name));

            const skipped = items.length - newItems.length;
            if (skipped > 0 && debug) {
                console.log(`DashboardDAO: Saltando ${skipped} elementos que ya existen.`);
            }

            if (newItems.length === 0) {
                if (debug) console.log("DashboardDAO: Todos los elementos ya existen, nada que guardar.");
                return 0;
            }

            const db = await getDatabase();
            const transaction = db.transaction(["DashboardItems"], "readwrite");
            const store = transaction.objectStore("DashboardItems");

            const lastPosition = await this.getLastPosition(store);
            let currentPosition = lastPosition + 1;

            if (debug) {
                console.log(`DashboardDAO: Última posición en DB: ${lastPosition}.`);
            }

            for (const item of newItems) {
                if (item.position === undefined || item.position === null) {
                    item.position = currentPosition;
                    currentPosition++;
                }

                if (item.type === "group") {
                    let groupCharPos = 1;
                    for (const char of item.characters) {
                        if (char.position === undefined || char.position === null) {
                            char.position = groupCharPos;
                        }
                        groupCharPos++;
                    }
                }

                store.add(item);
            }

            return new Promise((resolve, reject) => {
                transaction.oncomplete = () => {
                    if (debug) console.log("DashboardDAO: Guardado masivo completado.");
                    resolve(newItems.length);
                };
                transaction.onerror = (event) => {
                    const target = event.target as IDBTransaction;
                    console.error("DashboardDAO Error en transacción:", target.error);
                    reject(target.error);
                };
            });

        } catch (error) {
            console.error("DashboardDAO Error crítico en saveBulk:", error);
            throw error;
        }
    }

    public async getAll(): Promise<DashboardItem[]> {
        try {
            const db = await getDatabase();
            const transaction = db.transaction(["DashboardItems"], "readonly");
            const store = transaction.objectStore("DashboardItems");

            return new Promise((resolve, reject) => {
                const index = store.index("by_position");
                const request = index.getAll();
                request.onsuccess = () => resolve(request.result as DashboardItem[]);
                request.onerror = () => reject(request.error);
            });
        } catch (error) {
            console.error("DashboardDAO Error en getAll:", error);
            throw error;
        }
    }

    public async save(item: DashboardItem): Promise<number> {
        const existing = await this.getByName(item.name);
        if (existing) {
            if (debug) console.log(`DashboardDAO: '${item.name}' ya existe (id: ${existing.id}), saltando.`);
            return -1;
        }

        try {
            const db = await getDatabase();
            const transaction = db.transaction(["DashboardItems"], "readwrite");
            const store = transaction.objectStore("DashboardItems");

            if (item.position === undefined || item.position === null) {
                const lastPosition = await this.getLastPosition(store);
                item.position = lastPosition + 1;
                if (debug) {
                    console.log(`DashboardDAO: Asignando posición automática: ${item.position}`);
                }
            }

            const request = store.add(item);

            return new Promise((resolve, reject) => {
                request.onsuccess = () => {
                    const generatedId = request.result as number;
                    if (debug) console.log(`DashboardDAO: Elemento guardado con ID: ${generatedId}`);
                    resolve(generatedId);
                };
                transaction.onerror = (event) => {
                    const target = event.target as IDBTransaction;
                    console.error("DashboardDAO Error en transacción:", target.error);
                    reject(target.error);
                };
            });

        } catch (error) {
            console.error("DashboardDAO Error crítico en save:", error);
            throw error;
        }
    }

    public async delete(id: number): Promise<void> {
        if (debug) console.log("DashboardDAO: Delete function");
        try {
            const db = await getDatabase();
            const transaction = db.transaction(["DashboardItems"], "readwrite");
            const store = transaction.objectStore("DashboardItems");



            if (debug) console.log("DashboardDAO: Before delete");
            store.delete(id);
            if (debug) console.log("DashboardDAO: Deleted");

            return new Promise((resolve, reject) => {
                transaction.oncomplete = () => resolve();
                transaction.onerror = () => reject(transaction.error);
            });
        } catch (error) {
            console.error(`DashboardDAO Error en delete(${id}):`, error);
            throw error;
        }
    }

    public async getById(id: number): Promise<DashboardItem | null> {
        try {
            const db = await getDatabase();
            const transaction = db.transaction(["DashboardItems"], "readonly");
            const store = transaction.objectStore("DashboardItems");

            return new Promise((resolve, reject) => {
                const request = store.get(id);
                request.onsuccess = () => {
                    const result = request.result;
                    resolve(result ? (result as DashboardItem) : null);
                };
                request.onerror = () => reject(request.error);
            });
        } catch (error) {
            console.error(`DashboardDAO Error en getById(${id}):`, error);
            throw error;
        }
    }

    public async changePosition(id: number, newPos: number): Promise<void> {
        try {
            const items = await this.getAll();
            const itemIndex = items.findIndex(item => item.id === id);
            if (itemIndex === -1) {
                console.warn(`DashboardDAO: No se encontró ningún elemento con id ${id}`);
                return;
            }

            const [movedItem] = items.splice(itemIndex, 1);
            items.splice(newPos - 1, 0, movedItem);

            const db = await getDatabase();
            const transaction = db.transaction(["DashboardItems"], "readwrite");
            const store = transaction.objectStore("DashboardItems");

            for (let i = 0; i < items.length; i++) {
                items[i].position = i + 1;
                store.put(items[i]);
            }

            return new Promise((resolve, reject) => {
                transaction.oncomplete = () => {
                    if (debug) console.log("DashboardDAO: Posiciones actualizadas con éxito en DB.");
                    resolve();
                };
                transaction.onerror = () => {
                    console.error("DashboardDAO: Error al guardar las nuevas posiciones:", transaction.error);
                    reject(transaction.error);
                };
            });

        } catch (error) {
            console.error("DashboardDAO: Error crítico en changePosition:", error);
            throw error;
        }
    }

    public async changePositionInGroup(groupId: number, characterId: number, newPos: number): Promise<void> {
        try {
            const db = await getDatabase();
            const transaction = db.transaction(["DashboardItems"], "readwrite");
            const store = transaction.objectStore("DashboardItems");

            // Lectura y escritura en la misma transacción: nada puede colarse entre medias.
            const request = store.get(groupId);
            request.onsuccess = () => {
                const group = request.result as DashboardItem | undefined;
                if (!group || group.type !== "group") {
                    console.warn(`DashboardDAO: No se encontró ningún grupo con id ${groupId}`);
                    return;
                }

                const from = group.characters.findIndex(c => c.id === characterId);
                if (from === -1) {
                    console.warn(`DashboardDAO: El personaje ${characterId} no está en el grupo '${group.name}'`);
                    return;
                }

                const [moved] = group.characters.splice(from, 1);
                group.characters.splice(newPos - 1, 0, moved);
                group.characters.forEach((c, i) => { c.position = i + 1; });
                store.put(group);
            };

            return new Promise((resolve, reject) => {
                transaction.oncomplete = () => {
                    if (debug) console.log(`DashboardDAO: Orden del grupo ${groupId} actualizado.`);
                    resolve();
                };
                transaction.onerror = () => {
                    console.error("DashboardDAO: Error al guardar el orden del grupo:", transaction.error);
                    reject(transaction.error);
                };
            });

        } catch (error) {
            console.error("DashboardDAO: Error crítico en changePositionInGroup:", error);
            throw error;
        }
    }

    public async addCharacterToGroup(characterId: number, groupId: number): Promise<void> {
        try {
            const items = await this.getAll();

            const charIndex = items.findIndex(i => i.id === characterId && i.type === "character");
            const groupIndex = items.findIndex(i => i.id === groupId && i.type === "group");

            if (charIndex === -1) throw new Error(`Character con id ${characterId} no encontrado`);
            if (groupIndex === -1) throw new Error(`Group con id ${groupId} no encontrado`);

            const character = items[charIndex] as Character & { type: "character" };
            const group = items[groupIndex] as Group;

            const alreadyInGroup = group.characters.some(c => c.id === characterId);
            if (alreadyInGroup) {
                if (debug) console.log(`DashboardDAO: '${character.name}' ya está en el grupo '${group.name}'.`);
                return;
            }

            items.splice(charIndex, 1);

            const nextPos = group.characters.length + 1;
            const { type: _type, ...plainCharacter } = character;
            group.characters.push({
                ...plainCharacter,
                position: nextPos
            });

            for (let i = 0; i < items.length; i++) {
                items[i].position = i + 1;
            }

            const db = await getDatabase();
            const transaction = db.transaction(["DashboardItems"], "readwrite");
            const store = transaction.objectStore("DashboardItems");

            store.delete(characterId);

            for (const item of items) {
                store.put(item);
            }

            return new Promise((resolve, reject) => {
                transaction.oncomplete = () => {
                    if (debug) console.log(`DashboardDAO: '${character.name}' movido al grupo '${group.name}'.`);
                    resolve();
                };
                transaction.onerror = () => {
                    console.error("DashboardDAO: Error al mover personaje al grupo:", transaction.error);
                    reject(transaction.error);
                };
            });

        } catch (error) {
            console.error("DashboardDAO: Error crítico en addCharacterToGroup:", error);
            throw error;
        }
    }

    public async removeCharacterFromGroup(characterId: number, groupId: number): Promise<void> {
        try {
            const items = await this.getAll();

            const groupIndex = items.findIndex(i => i.id === groupId && i.type === "group");
            if (groupIndex === -1) throw new Error(`Group con id ${groupId} no encontrado`);

            const group = items[groupIndex] as Group;
            const charIndex = group.characters.findIndex(c => c.id === characterId);
            if (charIndex === -1) throw new Error(`Character con id ${characterId} no está en el grupo`);

            const [removedChar] = group.characters.splice(charIndex, 1);

            const dashboardItem: DashboardItem = {
                ...removedChar,
                type: "character"
            };

            items.splice(groupIndex + 1, 0, dashboardItem);

            for (let i = 0; i < items.length; i++) {
                items[i].position = i + 1;
            }

            const db = await getDatabase();
            const transaction = db.transaction(["DashboardItems"], "readwrite");
            const store = transaction.objectStore("DashboardItems");

            for (const item of items) {
                store.put(item);
            }

            return new Promise((resolve, reject) => {
                transaction.oncomplete = () => {
                    if (debug) console.log(`DashboardDAO: '${removedChar.name}' sacado del grupo '${group.name}'.`);
                    resolve();
                };
                transaction.onerror = () => {
                    console.error("DashboardDAO: Error al sacar personaje del grupo:", transaction.error);
                    reject(transaction.error);
                };
            });

        } catch (error) {
            console.error("DashboardDAO: Error crítico en removeCharacterFromGroup:", error);
            throw error;
        }
    }

    public async createGroup(name: string): Promise<number> {
        const existing = await this.getByName(name);
        if (existing) {
            if (existing.type !== "group") {
                throw new Error(`Ya existe un personaje llamado '${name}'`);
            }
            if (debug) console.log(`DashboardDAO: Grupo '${name}' ya existe.`);
            return existing.id!;
        }

        const group: Group = {
            name,
            type: "group",
            characters: []
        };

        return await this.save(group);
    }

    public async deleteGroup(id: number): Promise<void> {
        const existing = await this.getById(id);
        if (!existing || existing.type !== "group") {
            throw new Error(`Group con id ${id} no encontrado`);
        }

        const items = await this.getAll();
        const groupIndex = items.findIndex(i => i.id === id);
        if (groupIndex === -1) return;

        items.splice(groupIndex, 1);

        for (let i = 0; i < items.length; i++) {
            items[i].position = i + 1;
        }

        const db = await getDatabase();
        const transaction = db.transaction(["DashboardItems"], "readwrite");
        const store = transaction.objectStore("DashboardItems");

        store.delete(id);

        for (const item of items) {
            store.put(item);
        }

        return new Promise((resolve, reject) => {
            transaction.oncomplete = () => {
                if (debug) console.log(`DashboardDAO: Grupo '${existing.name}' eliminado.`);
                resolve();
            };
            transaction.onerror = () => {
                console.error("DashboardDAO: Error al eliminar grupo:", transaction.error);
                reject(transaction.error);
            };
        });
    }

    public async getByName(name: string): Promise<DashboardItem | null> {
        try {
            const db = await getDatabase();
            const transaction = db.transaction(["DashboardItems"], "readonly");
            const store = transaction.objectStore("DashboardItems");
            const index = store.index("by_name");

            return new Promise((resolve, reject) => {
                const request = index.get(name);
                request.onsuccess = () => {
                    const result = request.result;
                    resolve(result ? (result as DashboardItem) : null);
                };
                request.onerror = () => reject(request.error);
            });
        } catch (error) {
            console.error(`DashboardDAO Error en getByName("${name}"):`, error);
            throw error;
        }
    }

    private getLastPosition(store: IDBObjectStore): Promise<number> {
        return new Promise((resolve) => {
            const index = store.index("by_position");
            const request = index.openCursor(null, "prev");

            request.onsuccess = (event) => {
                const target = event.target as IDBRequest<IDBCursorWithValue | null>;
                const cursor = target.result;

                if (cursor) {
                    resolve(cursor.value.position ?? 0);
                } else {
                    resolve(0);
                }
            };

            request.onerror = () => resolve(0);
        });
    }
}
