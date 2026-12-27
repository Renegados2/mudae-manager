// verifica la tarea quick-finder
// Riesgo que cubre: el buscador lleva a otro servidor o a otra categoría cuando el mismo personaje está en varios sitios.
import { test } from "vitest";
import assert from "node:assert/strict";
import { findPlaces, listPlaces } from "../../src/domain/quickFind.ts";

const character = (id, name) => ({ id, name, kakera: 1, imgUrl: "x", type: "character" });
const content = [
    { collection: { id: 1, name: "One" }, items: [character(1, "Rem"), { id: 3, type: "group", name: "Remakes", characters: [character(2, "Emilia")] }] },
    { collection: { id: 2, name: "Two" }, items: [character(4, "Emilia"), { id: 6, type: "group", name: "Maids", characters: [character(5, "Rem"), character(7, "Dark Rem"), character(8, "Tremé")] }] },
];
const found = (query, openId) => findPlaces(listPlaces(content, openId), query).map(p => [p.id, p.collectionId, p.group?.id ?? null]);

test("cada resultado sabe su colección y su categoría, y la colección abierta va delante", () => {
    assert.deepEqual(found("emilia", 1), [[2, 1, 3], [4, 2, null]]);
    assert.deepEqual(found("emilia", 2), [[4, 2, null], [2, 1, 3]]);
});

test("lo más parecido primero, aunque esté en otra colección", () => {
    assert.deepEqual(found("rem", 1).map(([id]) => id), [1, 5, 3, 7, 8]);
});

test("sin texto o con # solo salen categorías", () => {
    assert.deepEqual(found("", 2).map(([id]) => id), [6, 3]);
    assert.deepEqual(found("#rem", 2).map(([id]) => id), [3]);
});
