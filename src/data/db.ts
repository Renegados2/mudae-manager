import { COLLECTION_COLORS } from "../domain/collection.js";
import DashboardItem from "../domain/dashboardItem.js";
import { isExample } from "../lib/exampleMode.js";
import { t } from "../i18n/index.js";

export const ITEMS = "DashboardItems";
export const COLLECTIONS = "Collections";
/** Qué cambió cada importación. Aparte de los items, para que abrir una colección no lo lea. */
export const HISTORY = "ImportHistory";
/** Índice de los items y del historial por la colección a la que pertenecen. */
export const BY_COLLECTION = "by_collection";

/** El ejemplo de la portada va en otra base de datos: no puede tocar la colección del visitante. */
const DB_NAME = isExample ? "MudaeManagerExample" : "MudaeManager";
/** 1: una sola colección · 2: tabla de colecciones, y cada item guarda la suya · 3: historial de kakera. */
const DB_VERSION = 3;

if (!window.indexedDB) {
    window.alert(t.errors.noIndexedDB);
}

let connection: Promise<IDBDatabase> | null = null;

export function getDatabase(): Promise<IDBDatabase> {
    connection ??= new Promise((resolve, reject) => {
        const request = window.indexedDB.open(DB_NAME, DB_VERSION);
        request.onerror = () => {
            window.alert(t.errors.database(request.error));
            reject(request.error);
        };
        // Otra pestaña sigue abierta con la versión anterior: al cerrarla, la apertura continúa sola.
        request.onblocked = () => window.alert(t.errors.otherTab);
        request.onupgradeneeded = ({ oldVersion }) => {
            if (oldVersion < 2) createCollections(request.result, request.transaction!);
            request.result.createObjectStore(HISTORY, { keyPath: "id", autoIncrement: true }).createIndex(BY_COLLECTION, "collectionId");
        };
        request.onsuccess = () => {
            const db = request.result;
            // No bloquear a una pestaña que traiga una versión más nueva.
            db.onversionchange = () => { db.close(); connection = null; };
            // El navegador puede cortar la conexión (iOS lo hace en segundo plano): la siguiente lectura abre otra.
            db.onclose = () => { connection = null; };
            resolve(db);
        };
    });
    return connection;
}

/** Todo ocurre en la transacción de actualización: si algo falla, el navegador deja los datos como estaban. */
function createCollections(db: IDBDatabase, transaction: IDBTransaction): void {
    for (const old of ["Character", "Group"]) {
        if (db.objectStoreNames.contains(old)) db.deleteObjectStore(old);
    }

    const items = db.objectStoreNames.contains(ITEMS)
        ? transaction.objectStore(ITEMS)
        : db.createObjectStore(ITEMS, { keyPath: "id", autoIncrement: true });
    for (const index of Array.from(items.indexNames)) items.deleteIndex(index);
    items.createIndex(BY_COLLECTION, "collectionId");

    // Lo que ya había pasa a ser la primera colección.
    const collections = db.createObjectStore(COLLECTIONS, { keyPath: "id", autoIncrement: true });
    const first = collections.add({ name: t.collections.defaultName, color: COLLECTION_COLORS[0], position: 1 });
    first.onsuccess = () => {
        const cursorRequest = items.openCursor();
        cursorRequest.onsuccess = () => {
            const cursor = cursorRequest.result;
            if (!cursor) return;
            cursor.update({ ...repair(cursor.value as DashboardItem), collectionId: first.result });
            cursor.continue();
        };
    };
}

/**
 * El importador antiguo leía "1.884 ka" como 1,884. El kakera siempre es entero, así que un valor con decimales
 * solo puede venir de ahí y se recupera multiplicando por mil.
 */
function repair(item: DashboardItem): DashboardItem {
    const fix = <T extends { kakera: number }>(c: T): T =>
        Number.isFinite(c.kakera) && !Number.isInteger(c.kakera) ? { ...c, kakera: Math.round(c.kakera * 1000) } : c;
    return item.type === "group" ? { ...item, characters: (item.characters ?? []).map(fix) } : fix(item);
}
