// verifica la tarea collections
// Riesgo que cubre: al pasar a varias colecciones, quien ya tenía la suya la pierde o la ve desordenada.
import { test } from "vitest";
import assert from "node:assert/strict";

/** Base de datos tal como la dejaba la versión 1. */
function createV1(items) {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open("MudaeManager", 1);
        request.onupgradeneeded = () => {
            const store = request.result.createObjectStore("DashboardItems", { keyPath: "id", autoIncrement: true });
            store.createIndex("by_position", "position");
            store.createIndex("by_name", "name");
            for (const item of items) store.add(item);
        };
        request.onsuccess = () => { request.result.close(); resolve(); };
        request.onerror = () => reject(request.error);
    });
}

test("lo guardado con la versión 1 pasa entero a la primera colección, con los kakeras de miles corregidos", async () => {
    await createV1([
        { id: 1, type: "character", name: "Rem", kakera: 1.884, imgUrl: "https://x/1", position: 2 },
        { id: 7, type: "group", name: "favs", position: 1, characters: [{ id: 4, name: "Ram", kakera: 1.88, imgUrl: "https://x/4", position: 1 }] },
        { id: 9, type: "character", name: "Emilia", kakera: 103, imgUrl: "https://x/9", position: 3 },
    ]);
    const { getAll, listCollections } = await import("../../src/data/collectionStore.ts");

    const collections = await listCollections();
    assert.deepEqual(collections.map(c => c.name), ["My collection"]);
    const items = await getAll(collections[0].id);
    assert.deepEqual(items.map(i => [i.id, i.name, i.position]), [[7, "favs", 1], [1, "Rem", 2], [9, "Emilia", 3]]);
    assert.deepEqual(items.map(i => i.kakera), [undefined, 1884, 103]);
    assert.deepEqual(items[0].characters, [{ id: 4, name: "Ram", kakera: 1880, imgUrl: "https://x/4", position: 1 }]);
});
