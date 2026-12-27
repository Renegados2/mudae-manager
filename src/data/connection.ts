import { database, debug, error } from "../env.js";
import { upgradeDatabase } from "./schema.js";

if (!window.indexedDB) {
    window.alert(error.indexedDBNotSupported);
}

let dbInstance: IDBDatabase | null = null;
let connectionPromise: Promise<IDBDatabase> | null = null;

export function getDatabase(): Promise<IDBDatabase> {
    if (dbInstance) return Promise.resolve(dbInstance);

    if (connectionPromise) return connectionPromise;

    connectionPromise = new Promise((resolve, reject) => {
        const request: IDBOpenDBRequest = window.indexedDB.open(database.name, 1);

        request.onerror = (event: Event) => {
            const target = event.target as IDBOpenDBRequest;
            alert("Database error: " + target.error);
            reject(target.error);
        };

        request.onupgradeneeded = (event: IDBVersionChangeEvent) => {
            const target = event.target as IDBOpenDBRequest;
            const db = target.result;
            const transaction = target.transaction!;
            upgradeDatabase(db, transaction);
        };

        request.onsuccess = (event: Event) => {
            if(debug) console.log("DB opened successfully");
            const target = event.target as IDBOpenDBRequest;
            dbInstance = target.result;
            resolve(dbInstance);
        };
    });

    return connectionPromise;
}