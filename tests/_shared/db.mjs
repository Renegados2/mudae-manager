// helpers de base de datos de los tests (DAO real sobre fake-indexeddb)
// Riesgo que cubre: ninguno por sí mismo; vacía la base entre tests y cuenta escrituras.
import { getDatabase } from "../../src/data/connection.ts";
import { DashboardIDB } from "../../src/data/DashboardIDB.ts";

export const dao = new DashboardIDB();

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

/** Personajes con nombres dados, en ese orden (posiciones 1..N). Devuelve los items guardados. */
export async function seedCharacters(names) {
    await dao.saveBulk(names.map(name => ({ name, kakera: 1, imgUrl: "x", type: "character" })));
    return dao.getAll();
}

/** Nombres de primer nivel en orden de posición. */
export async function topNames() {
    return (await dao.getAll()).map(i => i.name);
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
