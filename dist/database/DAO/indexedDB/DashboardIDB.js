import { debug } from "../../../env.js";
import { getDatabase } from "../../connection.js";
export class DashboardIDB {
    async saveBulk(items) {
        if (items.length === 0) {
            if (debug)
                console.log("DashboardDAO: No hay elementos para guardar.");
            return;
        }
        try {
            const existingNames = new Set((await this.getAll()).map(i => i.name));
            const newItems = items.filter(item => !existingNames.has(item.name));
            const skipped = items.length - newItems.length;
            if (skipped > 0 && debug) {
                console.log(`DashboardDAO: Saltando ${skipped} elementos que ya existen.`);
            }
            if (newItems.length === 0) {
                if (debug)
                    console.log("DashboardDAO: Todos los elementos ya existen, nada que guardar.");
                return;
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
                    if (debug)
                        console.log("DashboardDAO: Guardado masivo completado.");
                    resolve();
                };
                transaction.onerror = (event) => {
                    const target = event.target;
                    console.error("DashboardDAO Error en transacción:", target.error);
                    reject(target.error);
                };
            });
        }
        catch (error) {
            console.error("DashboardDAO Error crítico en saveBulk:", error);
            throw error;
        }
    }
    async getAll() {
        try {
            const db = await getDatabase();
            const transaction = db.transaction(["DashboardItems"], "readonly");
            const store = transaction.objectStore("DashboardItems");
            return new Promise((resolve, reject) => {
                const index = store.index("by_position");
                const request = index.getAll();
                request.onsuccess = () => resolve(request.result);
                request.onerror = () => reject(request.error);
            });
        }
        catch (error) {
            console.error("DashboardDAO Error en getAll:", error);
            throw error;
        }
    }
    async save(item) {
        const existing = await this.getByName(item.name);
        if (existing) {
            if (debug)
                console.log(`DashboardDAO: '${item.name}' ya existe (id: ${existing.id}), saltando.`);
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
                    const generatedId = request.result;
                    if (debug)
                        console.log(`DashboardDAO: Elemento guardado con ID: ${generatedId}`);
                    resolve(generatedId);
                };
                transaction.onerror = (event) => {
                    const target = event.target;
                    console.error("DashboardDAO Error en transacción:", target.error);
                    reject(target.error);
                };
            });
        }
        catch (error) {
            console.error("DashboardDAO Error crítico en save:", error);
            throw error;
        }
    }
    async delete(id) {
        if (debug)
            console.log("DashboardDAO: Delete function");
        try {
            const db = await getDatabase();
            const transaction = db.transaction(["DashboardItems"], "readwrite");
            const store = transaction.objectStore("DashboardItems");
            if (debug)
                console.log("DashboardDAO: Before delete");
            store.delete(id);
            if (debug)
                console.log("DashboardDAO: Deleted");
            return new Promise((resolve, reject) => {
                transaction.oncomplete = () => resolve();
                transaction.onerror = () => reject(transaction.error);
            });
        }
        catch (error) {
            console.error(`DashboardDAO Error en delete(${id}):`, error);
            throw error;
        }
    }
    async getById(id) {
        try {
            const db = await getDatabase();
            const transaction = db.transaction(["DashboardItems"], "readonly");
            const store = transaction.objectStore("DashboardItems");
            return new Promise((resolve, reject) => {
                const request = store.get(id);
                request.onsuccess = () => {
                    const result = request.result;
                    resolve(result ? result : null);
                };
                request.onerror = () => reject(request.error);
            });
        }
        catch (error) {
            console.error(`DashboardDAO Error en getById(${id}):`, error);
            throw error;
        }
    }
    async changePosition(id, newPos) {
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
                    if (debug)
                        console.log("DashboardDAO: Posiciones actualizadas con éxito en DB.");
                    resolve();
                };
                transaction.onerror = () => {
                    console.error("DashboardDAO: Error al guardar las nuevas posiciones:", transaction.error);
                    reject(transaction.error);
                };
            });
        }
        catch (error) {
            console.error("DashboardDAO: Error crítico en changePosition:", error);
            throw error;
        }
    }
    async addCharacterToGroup(characterId, groupId) {
        try {
            const items = await this.getAll();
            const charIndex = items.findIndex(i => i.id === characterId && i.type === "character");
            const groupIndex = items.findIndex(i => i.id === groupId && i.type === "group");
            if (charIndex === -1)
                throw new Error(`Character con id ${characterId} no encontrado`);
            if (groupIndex === -1)
                throw new Error(`Group con id ${groupId} no encontrado`);
            const character = items[charIndex];
            const group = items[groupIndex];
            const alreadyInGroup = group.characters.some(c => c.id === characterId);
            if (alreadyInGroup) {
                if (debug)
                    console.log(`DashboardDAO: '${character.name}' ya está en el grupo '${group.name}'.`);
                return;
            }
            items.splice(charIndex, 1);
            const nextPos = group.characters.length + 1;
            group.characters.push({
                ...character,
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
                    if (debug)
                        console.log(`DashboardDAO: '${character.name}' movido al grupo '${group.name}'.`);
                    resolve();
                };
                transaction.onerror = () => {
                    console.error("DashboardDAO: Error al mover personaje al grupo:", transaction.error);
                    reject(transaction.error);
                };
            });
        }
        catch (error) {
            console.error("DashboardDAO: Error crítico en addCharacterToGroup:", error);
            throw error;
        }
    }
    async removeCharacterFromGroup(characterId, groupId) {
        try {
            const items = await this.getAll();
            const groupIndex = items.findIndex(i => i.id === groupId && i.type === "group");
            if (groupIndex === -1)
                throw new Error(`Group con id ${groupId} no encontrado`);
            const group = items[groupIndex];
            const charIndex = group.characters.findIndex(c => c.id === characterId);
            if (charIndex === -1)
                throw new Error(`Character con id ${characterId} no está en el grupo`);
            const [removedChar] = group.characters.splice(charIndex, 1);
            const dashboardItem = {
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
                    if (debug)
                        console.log(`DashboardDAO: '${removedChar.name}' sacado del grupo '${group.name}'.`);
                    resolve();
                };
                transaction.onerror = () => {
                    console.error("DashboardDAO: Error al sacar personaje del grupo:", transaction.error);
                    reject(transaction.error);
                };
            });
        }
        catch (error) {
            console.error("DashboardDAO: Error crítico en removeCharacterFromGroup:", error);
            throw error;
        }
    }
    async createGroup(name) {
        const existing = await this.getByName(name);
        if (existing) {
            if (debug)
                console.log(`DashboardDAO: Grupo '${name}' ya existe.`);
            return existing.id;
        }
        const group = {
            name,
            type: "group",
            characters: []
        };
        return await this.save(group);
    }
    async deleteGroup(id) {
        const existing = await this.getById(id);
        if (!existing || existing.type !== "group") {
            throw new Error(`Group con id ${id} no encontrado`);
        }
        const items = await this.getAll();
        const groupIndex = items.findIndex(i => i.id === id);
        if (groupIndex === -1)
            return;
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
                if (debug)
                    console.log(`DashboardDAO: Grupo '${existing.name}' eliminado.`);
                resolve();
            };
            transaction.onerror = () => {
                console.error("DashboardDAO: Error al eliminar grupo:", transaction.error);
                reject(transaction.error);
            };
        });
    }
    async getByName(name) {
        try {
            const db = await getDatabase();
            const transaction = db.transaction(["DashboardItems"], "readonly");
            const store = transaction.objectStore("DashboardItems");
            const index = store.index("by_name");
            return new Promise((resolve, reject) => {
                const request = index.get(name);
                request.onsuccess = () => {
                    const result = request.result;
                    resolve(result ? result : null);
                };
                request.onerror = () => reject(request.error);
            });
        }
        catch (error) {
            console.error(`DashboardDAO Error en getByName("${name}"):`, error);
            throw error;
        }
    }
    getLastPosition(store) {
        return new Promise((resolve) => {
            const index = store.index("by_position");
            const request = index.openCursor(null, "prev");
            request.onsuccess = (event) => {
                const target = event.target;
                const cursor = target.result;
                if (cursor) {
                    resolve(cursor.value.position ?? 0);
                }
                else {
                    resolve(0);
                }
            };
            request.onerror = () => resolve(0);
        });
    }
}
