import { debug } from "../../../env.js";
import { getDatabase } from "../../connection.js";
import Group from "../../../models/group";
import { GroupDAO } from "../interfaces/GroupDAO";

export class GroupIDB implements GroupDAO {

    public async save(group: Group): Promise<number> {
        try {
            const db = await getDatabase();
            const transaction = db.transaction(["Group"], "readwrite");
            const store = transaction.objectStore("Group");

            if (group.global_position === undefined || group.global_position === null) {
                const lastGlobalPos = await this.getLastGlobalPositionFromStore(store);
                group.global_position = lastGlobalPos + 1;

                if (debug) {
                    console.log(`GroupDAO: Asignando posición automática: ${group.global_position}`);
                }
            }

            const request = store.add(group);

            return new Promise((resolve, reject) => {
                request.onsuccess = () => {
                    const generatedId = request.result as number;
                    if (debug) console.log(`GroupDAO: Grupo '${group.name}' guardado con ID: ${generatedId}`);
                    resolve(generatedId);
                };

                transaction.onerror = (event) => {
                    const target = event.target as IDBTransaction;
                    console.error("GroupDAO: Error en la transacción:", target.error);
                    reject(target.error);
                };
            });

        } catch (error) {
            console.error("GroupDAO: Error crítico en save:", error);
            throw error;
        }
    }

    public async getAll(): Promise<Group[]> {
        try {
            const db = await getDatabase();
            const transaction = db.transaction(["Group"], "readonly");
            const store = transaction.objectStore("Group");

            return new Promise((resolve, reject) => {
                const request = store.getAll();
                request.onsuccess = () => resolve(request.result as Group[]);
                request.onerror = () => reject(request.error);
            });
        } catch (error) {
            console.error("DAO Error en GroupIDB.getAll:", error);
            throw error;
        }
    }

    public async getById(id: number): Promise<Group | null> {
        try {
            const db = await getDatabase();
            const transaction = db.transaction(["Group"], "readonly");
            const store = transaction.objectStore("Group");

            return new Promise((resolve, reject) => {
                const request = store.get(id);
                request.onsuccess = () => {
                    const result = request.result;
                    resolve(result ? (result as Group) : null);
                };
                request.onerror = () => reject(request.error);
            });
        } catch (error) {
            console.error(`DAO Error en GroupIDB.getById(${id}):`, error);
            throw error;
        }
    }

    private getLastGlobalPositionFromStore(store: IDBObjectStore): Promise<number> {
        return new Promise((resolve) => {
            const index = store.index("by_global_position");
            const request = index.openCursor(null, "prev");

            request.onsuccess = (event) => {
                const target = event.target as IDBRequest<IDBCursorWithValue | null>;
                const cursor = target.result;

                if (cursor) {
                    const lastGroup = cursor.value;
                    resolve(lastGroup.global_position ?? 0);
                } else {
                    resolve(0);
                }
            };

            request.onerror = () => resolve(0);
        });
    }
}