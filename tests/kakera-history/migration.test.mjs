// verifica la tarea kakera-history
// Riesgo que cubre: añadir el historial a la base de datos toca las colecciones que ya había.
import { test } from "vitest";
import assert from "node:assert/strict";

/** Base de datos tal como la dejaba la versión 2. */
function createV2(collections, items) {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open("MudaeManager", 2);
        request.onupgradeneeded = () => {
            const store = request.result.createObjectStore("DashboardItems", { keyPath: "id", autoIncrement: true });
            store.createIndex("by_collection", "collectionId");
            const names = request.result.createObjectStore("Collections", { keyPath: "id", autoIncrement: true });
            for (const collection of collections) names.add(collection);
            for (const item of items) store.add(item);
        };
        request.onsuccess = () => { request.result.close(); resolve(); };
        request.onerror = () => reject(request.error);
    });
}

test("las colecciones de la versión 2 se quedan igual y empiezan sin historial", async () => {
    const collections = [{ id: 1, name: "A", color: "#4752c4", position: 2 }, { id: 3, name: "B", color: "#4752c4", position: 1 }];
    const items = [
        { id: 1, type: "character", name: "Rem", kakera: 10, imgUrl: "https://x/1", position: 1, collectionId: 1 },
        { id: 5, type: "group", name: "favs", position: 1, collectionId: 3, characters: [{ id: 4, name: "Ram", kakera: 7, imgUrl: "https://x/4", position: 1 }] },
    ];
    await createV2(collections, items);
    const { getAll, getHistory, listCollections } = await import("../../src/data/collectionStore.ts");

    assert.deepEqual(await listCollections(), [collections[1], collections[0]]);
    assert.deepEqual(await getAll(1), [items[0]]);
    assert.deepEqual(await getAll(3), [items[1]]);
    assert.deepEqual(await getHistory(1), []);
});
