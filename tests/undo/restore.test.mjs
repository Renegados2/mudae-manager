// verifica la tarea undo
// Riesgo que cubre: Deshacer un borrado pisa los cambios hechos después, duplica personajes o los devuelve a otro sitio.
import { test } from "vitest";
import assert from "node:assert/strict";
import { deleteFromGroup, deleteItem, moveCharacter, moveItem, restoreRemoved } from "../../src/domain/operations.ts";

const character = (id, name) => ({ id, name, kakera: 1, imgUrl: "x" });
const top = (id, name) => ({ type: "character", ...character(id, name) });
const group = (id, name, ...characters) => ({ type: "group", id, name, characters: characters.map((c, i) => ({ ...c, position: i + 1 })) });
/** "A", "favs(X,Y)", … en orden. */
const shape = (items) => items.map(i => i.type === "group" ? `${i.name}(${i.characters.map(c => c.name)})` : i.name);

const before = [top(1, "A"), top(2, "B"), group(3, "favs", character(11, "X"), character(12, "Y"), character(13, "Z")), top(4, "C")];

test("un personaje vuelve a su sitio, suelto o dentro de su categoría", () => {
    const loose = deleteItem(before, 2);
    assert.deepEqual(shape(restoreRemoved(loose, before, loose)), ["A", "B", "favs(X,Y,Z)", "C"]);
    const first = deleteItem(before, 1);
    assert.deepEqual(shape(restoreRemoved(first, before, first)), ["A", "B", "favs(X,Y,Z)", "C"]);

    const inside = deleteFromGroup(before, 3, 12);
    const restored = restoreRemoved(inside, before, inside);
    assert.deepEqual(shape(restored), shape(before));
    assert.deepEqual(restored[2].characters.map(c => c.position), [1, 2, 3]);
});

test("conserva lo que cambió después de borrar", () => {
    const after = deleteItem(before, 3);
    const later = moveItem([...after, top(5, "New")], 4, 1); // C al principio y uno nuevo al final
    assert.deepEqual(shape(restoreRemoved(later, before, after)), ["C", "A", "B", "favs(X,Y,Z)", "New"]);

    const afterInside = deleteFromGroup(before, 3, 12);
    const moved = moveCharacter(afterInside, 11, 3, null); // X sale de la categoría
    assert.deepEqual(shape(restoreRemoved(moved, before, afterInside)), ["A", "B", "favs(Y,Z)", "X", "C"]);
});

test("deshacer dos veces o tras volver a añadir el personaje no lo duplica", () => {
    const after = deleteItem(before, 2);
    const once = restoreRemoved(after, before, after);
    assert.deepEqual(shape(restoreRemoved(once, before, after)), shape(before));

    const withoutGroup = deleteItem(before, 3);
    const readded = [...withoutGroup, top(9, "Y")];
    assert.deepEqual(shape(restoreRemoved(readded, before, withoutGroup)), ["A", "B", "favs(X,Z)", "C", "Y"]);
});

test("si su categoría ya no existe, el personaje vuelve suelto", () => {
    const after = deleteFromGroup(before, 3, 12);
    assert.deepEqual(shape(restoreRemoved(deleteItem(after, 3), before, after)), ["A", "B", "C", "Y"]);
});
