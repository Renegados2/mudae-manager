// helpers de base de datos de los tests (almacén real sobre fake-indexeddb)
// Riesgo que cubre: ninguno por sí mismo; vacía la base entre tests y cuenta escrituras.
import { getDatabase } from "../../src/data/db.ts";
import { getAll, listCollections, update } from "../../src/data/collectionStore.ts";
import * as op from "../../src/domain/operations.ts";

/** Id de la primera colección, la que crea la base de datos al abrirse. */
export const firstCollection = async () => (await listCollections())[0].id;

const change = async (fn) => update(await firstCollection(), fn);

/** Operaciones del dominio aplicadas a la primera colección guardada. */
export const store = {
    getAll: async () => getAll(await firstCollection()),
    add: (item) => change(items => [...items, item]),
    moveItem: (id, pos) => change(items => op.moveItem(items, id, pos)),
    moveInGroup: (groupId, id, pos) => change(items => op.moveInGroup(items, groupId, id, pos)),
    moveCharacter: (id, from, to) => change(items => op.moveCharacter(items, id, from, to)),
    createGroup: (name) => change(items => op.createGroup(items, name)),
};

/** Vacía el almacén (la conexión se comparte en todo el archivo de tests). */
export async function clearDb() {
    const db = await getDatabase();
    await new Promise((resolve, reject) => {
        const tx = db.transaction(["DashboardItems"], "readwrite");
        tx.objectStore("DashboardItems").clear();
        tx.oncomplete = resolve;
        tx.onerror = () => reject(tx.error);
    });
}

/** Personajes con nombres dados, en ese orden. Devuelve los items guardados. */
export async function seedCharacters(names) {
    await change(items => op.addCharacters(items, names.map(name => ({ name, kakera: 1, imgUrl: "x" }))));
    return store.getAll();
}

/** Nombres de primer nivel en orden de posición. */
export async function topNames() {
    return (await store.getAll()).map(i => i.name);
}

/** Cuenta las llamadas a IDBObjectStore.put mientras corre `fn`. */
export async function countPuts(fn) {
    const proto = globalThis.IDBObjectStore.prototype;
    const original = proto.put;
    let puts = 0;
    proto.put = function (...args) { puts++; return original.apply(this, args); };
    try {
        await fn();
    } finally {
        proto.put = original;
    }
    return puts;
}
