import { database, debug } from "../env.js";

export function upgradeDatabase(db: IDBDatabase, transaction: IDBTransaction) {
    if (debug) console.log(`Iniciando la automatización para la base de datos: ${database.name}`);

    const oldStores = ["Character", "Group"];
    oldStores.forEach(storeName => {
        if (db.objectStoreNames.contains(storeName)) {
            db.deleteObjectStore(storeName);
        }
    });

    database.tables.forEach((table) => {
        let store: IDBObjectStore;

        // Tables

        store = createTable(table, db, transaction)

        // indexes
        if (table.indexes && table.indexes.length > 0) {
            table.indexes.forEach((idx) => {
                if (!store.indexNames.contains(idx.alias)) {
                    store.createIndex(idx.alias, idx.field, {
                        unique: idx.unique || false
                    });
                    if (debug) console.log(`Índice creado para [${table.name}]: ${idx.alias} -> (${idx.field})`);
                }
            });
        }
    });

    if (debug) console.log("¡Estructura generada al 100% mediante Arrays!");
}

function createTable(table: any, db: IDBDatabase, transaction: IDBTransaction) {
    let result
    if (!db.objectStoreNames.contains(table.name)) {
        result = db.createObjectStore(table.name, {
            keyPath: table.keyPath,
            autoIncrement: table.autoIncrement
        });
        if (debug) console.log(`Tabla creada de forma automatizada: ${table.name}`);
    } else {
        result = transaction.objectStore(table.name);
    }
    return result
}