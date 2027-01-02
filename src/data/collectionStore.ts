import Collection, { CollectionWithItems, DiscordOrder } from "../domain/collection.js";
import DashboardItem from "../domain/dashboardItem.js";
import { ImportRecord } from "../domain/history.js";
import { BY_COLLECTION, COLLECTIONS, getDatabase, HISTORY, ITEMS } from "./db.js";

const byPosition = (a: { position?: number }, b: { position?: number }) => (a.position ?? Infinity) - (b.position ?? Infinity) || 0;

/** Avisa a las demás pestañas de que algo ha cambiado. Falta en navegadores antiguos: entonces solo se ve al recargar. */
const otherTabs = typeof BroadcastChannel === "function" ? new BroadcastChannel("mudae:data") : null;

/** `handler` se llama cuando otra pestaña guarda un cambio (nunca por los de esta). */
export function onOtherTabChange(handler: () => void): void {
    if (otherTabs) otherTabs.onmessage = handler;
}

/**
 * Abre una transacción sobre las tablas, ejecuta `work` y espera a que termine.
 * Si `work` lanza (también dentro de `guard`), se deshace entera y la promesa falla con ese mismo error.
 */
async function run<T>(
    mode: IDBTransactionMode,
    work: (stores: { items: IDBObjectStore; collections: IDBObjectStore; history: IDBObjectStore }, guard: (fn: () => void) => () => void) => () => T
): Promise<T> {
    const db = await getDatabase();
    const transaction = db.transaction([COLLECTIONS, ITEMS, HISTORY], mode);
    return new Promise<T>((resolve, reject) => {
        let failure: unknown;
        let result: (() => T) | undefined;
        const guard = (fn: () => void) => () => {
            try {
                fn();
            } catch (err) {
                failure = err;
                transaction.abort();
            }
        };
        transaction.oncomplete = () => {
            if (mode === "readwrite") otherTabs?.postMessage(null);
            resolve(result!());
        };
        transaction.onabort = () => reject(failure ?? transaction.error ?? new Error("Transacción cancelada"));
        guard(() => {
            result = work({
                items: transaction.objectStore(ITEMS),
                collections: transaction.objectStore(COLLECTIONS),
                history: transaction.objectStore(HISTORY),
            }, guard);
        })();
    });
}

/** Items de una colección, en orden. */
export function getAll(collectionId: number): Promise<DashboardItem[]> {
    return run("readonly", ({ items }) => {
        const request = items.index(BY_COLLECTION).getAll(collectionId);
        return () => (request.result as DashboardItem[]).sort(byPosition);
    });
}

/**
 * Lee la colección, le aplica `change` (una función de domain/operations.ts) y escribe solo lo que cambia, todo en
 * una transacción: si algo falla no se guarda nada. Devuelve cómo queda la colección, con los ids de lo nuevo.
 * `record` devuelve lo que haya que apuntar en el historial (con `id`, sustituye a ese registro), o null si nada.
 */
export function update(
    collectionId: number,
    change: (items: DashboardItem[]) => DashboardItem[],
    record?: (before: DashboardItem[], after: DashboardItem[]) => ImportRecord | null,
): Promise<DashboardItem[]> {
    return run("readwrite", ({ items, collections, history }, guard) => {
        let after: DashboardItem[] = [];
        const exists = collections.getKey(collectionId);
        const request = items.index(BY_COLLECTION).getAll(collectionId);
        request.onsuccess = guard(() => {
            // Otra pestaña puede haberla borrado o haber restaurado una copia.
            if (exists.result === undefined) throw new Error(`No existe la colección ${collectionId}`);
            const before = (request.result as DashboardItem[]).sort(byPosition);
            const stored = new Set(before);
            after = change([...before]).map((item, i) => {
                if (stored.has(item) && item.position === i + 1) return item;
                return { ...item, position: i + 1, collectionId };
            });

            const entry = record?.(before, after);
            if (entry) {
                const put = history.put({ ...entry, collectionId });
                put.onsuccess = () => { entry.id = put.result as number; };
            }

            const kept = new Set(after.map(i => i.id));
            for (const item of before) {
                if (!kept.has(item.id)) items.delete(item.id!);
            }
            for (const item of after) {
                if (stored.has(item)) continue;
                const put = items.put(item);
                put.onsuccess = () => { item.id = put.result as number; };
            }
        });
        return () => after;
    });
}

/** Historial de importaciones de una colección, de la más antigua a la más reciente. */
export function getHistory(collectionId: number): Promise<ImportRecord[]> {
    return run("readonly", ({ history }) => {
        const request = history.index(BY_COLLECTION).getAll(collectionId);
        return () => (request.result as ImportRecord[]).sort((a, b) => a.date - b.date);
    });
}

export function listCollections(): Promise<Collection[]> {
    return run("readonly", ({ collections }) => {
        const request = collections.getAll();
        return () => (request.result as Collection[]).sort(byPosition);
    });
}

/** Crea la colección o, si ya tiene `id`, guarda sus cambios. Devuelve el id. */
export function saveCollection(collection: Collection): Promise<number> {
    return run("readwrite", ({ collections }, guard) => {
        let saved: IDBRequest<IDBValidKey>;
        const existing = collections.getAll();
        existing.onsuccess = guard(() => {
            const all = existing.result as Collection[];
            const stored = all.find(c => c.id === collection.id);
            if (collection.id !== undefined && !stored) throw new Error(`No existe la colección ${collection.id}`);
            const last = Math.max(0, ...all.map(c => c.position ?? 0));
            // El orden de Discord solo lo cambia `saveDiscordOrder`: el de quien edita puede haberse quedado viejo.
            saved = collections.put({ ...collection, position: collection.position ?? last + 1, discordOrder: stored?.discordOrder });
        });
        return () => saved.result as number;
    });
}

export function saveDiscordOrder(collectionId: number, discordOrder: DiscordOrder): Promise<void> {
    return run("readwrite", ({ collections }, guard) => {
        const stored = collections.get(collectionId);
        stored.onsuccess = guard(() => {
            if (!stored.result) throw new Error(`No existe la colección ${collectionId}`);
            collections.put({ ...stored.result, discordOrder });
        });
        return () => undefined;
    });
}

/** Borra una colección con todo su contenido y lo devuelve, para poder deshacerlo. Siempre queda al menos una. */
export function deleteCollection(id: number): Promise<CollectionWithItems> {
    return run("readwrite", ({ items, collections, history }, guard) => {
        const all = collections.getAll();
        const records = history.index(BY_COLLECTION).getAll(id);
        const content = items.index(BY_COLLECTION).getAll(id);
        content.onsuccess = guard(() => {
            if (!(all.result as Collection[]).some(c => c.id === id)) throw new Error(`No existe la colección ${id}`);
            if (all.result.length === 1) throw new Error("No se puede borrar la única colección");
            collections.delete(id);
            for (const item of content.result as DashboardItem[]) items.delete(item.id!);
            for (const record of records.result as ImportRecord[]) history.delete(record.id!);
        });
        return () => ({ collection: (all.result as Collection[]).find(c => c.id === id)!, items: content.result, history: records.result });
    });
}

/** Deshace `deleteCollection`. Con `add`, si algún id ya estuviera ocupado falla sin pisar nada. */
export function restoreCollection({ collection, items: content, history: records = [] }: CollectionWithItems): Promise<void> {
    return run("readwrite", ({ items, collections, history }) => {
        collections.add(collection);
        for (const item of content) items.add(item);
        for (const record of records) history.add(record);
        return () => undefined;
    });
}

/** Todas las colecciones con su contenido, en orden. `withHistory`: también su historial (para la copia de seguridad). */
export function readAll(withHistory = false): Promise<CollectionWithItems[]> {
    return run("readonly", ({ items, collections, history }) => {
        const all = collections.getAll();
        const content = items.getAll();
        const records = withHistory ? history.getAll() : null;
        return () => {
            const sorted = (content.result as DashboardItem[]).sort(byPosition);
            return (all.result as Collection[]).sort(byPosition)
                .map(collection => ({
                    collection,
                    items: sorted.filter(i => i.collectionId === collection.id),
                    ...(records && { history: (records.result as ImportRecord[]).filter(r => r.collectionId === collection.id) }),
                }));
        };
    });
}

/**
 * Sustituye todas las colecciones por las de una copia. Los ids se asignan aquí: los de los personajes que están dentro de
 * una categoría no los conoce la base de datos, así que cada categoría recibe uno mayor que los de sus personajes. Al
 * guardarla, el contador automático salta por encima de todos ellos y ningún personaje futuro los repite.
 */
export function replaceAll(content: readonly CollectionWithItems[]): Promise<void> {
    return run("readwrite", ({ items, collections, history }) => {
        items.clear();
        collections.clear();
        history.clear();
        let nextId = 1;
        content.forEach(({ collection, items: list, history: records = [] }, c) => {
            const { id: _id, ...data } = collection;
            const added = collections.add({ ...data, position: c + 1 });
            const prepared = list.map((item, i) => {
                const withIds = item.type === "group"
                    ? { ...item, characters: item.characters.map((character, p) => ({ ...character, id: nextId++, position: p + 1 })) }
                    : item;
                return { ...withIds, id: nextId++, position: i + 1 };
            });
            added.onsuccess = () => {
                for (const item of prepared) items.add({ ...item, collectionId: added.result as number });
                for (const record of records) history.add({ ...record, collectionId: added.result as number });
            };
        });
        return () => undefined;
    });
}
