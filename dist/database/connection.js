import { database, debug, error } from "../env.js";
import { upgradeDatabase } from "./schema.js";
if (!window.indexedDB) {
    window.alert(error.indexedDBNotSupported);
}
let dbInstance = null;
let connectionPromise = null;
export function getDatabase() {
    if (dbInstance)
        return Promise.resolve(dbInstance);
    if (connectionPromise)
        return connectionPromise;
    connectionPromise = new Promise((resolve, reject) => {
        const request = window.indexedDB.open(database.name, 1);
        request.onerror = (event) => {
            const target = event.target;
            alert("Database error: " + target.error);
            reject(target.error);
        };
        request.onupgradeneeded = (event) => {
            const target = event.target;
            const db = target.result;
            const transaction = target.transaction;
            upgradeDatabase(db, transaction);
        };
        request.onsuccess = (event) => {
            if (debug)
                console.log("DB opened successfully");
            const target = event.target;
            dbInstance = target.result;
            resolve(dbInstance);
        };
    });
    return connectionPromise;
}
