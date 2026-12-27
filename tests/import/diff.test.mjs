// verifica la tarea import (volver a importar)
// Riesgo que cubre: reimportar borra a alguien sin haberlo elegido, pierde un kakera conocido o cambia el orden y las categorías.
import { test } from "vitest";
import assert from "node:assert/strict";
import { applyImport, diffImport } from "../../src/domain/importDiff.ts";
import { deleteFromGroup, deleteItem, restoreRemoved } from "../../src/domain/operations.ts";

const listed = (name, kakera, imgUrl = "x") => ({ name, kakera, imgUrl });
const saved = (id, name, kakera, position) => ({ id, name, kakera, imgUrl: "x", position });
const collection = () => [
    { ...saved(1, "Rem", 100, 1), type: "character" },
    { id: 2, type: "group", name: "favs", position: 2, characters: [saved(3, "Ram", 50, 1), saved(4, "Emilia", 60, 2)] },
    { ...saved(5, "Beatrice", 70, 3), type: "character" },
];
const names = (items) => items.map(i => i.type === "group" ? [i.name, i.characters.map(c => c.name)] : i.name);

test("separa nuevos, actualizados y ausentes, también dentro de una categoría", () => {
    const { added, updated, missing } = diffImport(collection(), [listed("Rem", 120), listed("Emilia", 60, "y"), listed("Puck", 10)]);
    assert.deepEqual(added.map(c => c.name), ["Puck"]);
    assert.deepEqual(updated.map(u => [u.after.name, u.before.kakera, u.after.kakera, u.after.imgUrl]), [["Rem", 100, 120, "x"], ["Emilia", 60, 60, "y"]]);
    assert.deepEqual(missing.map(m => [m.character.name, m.category]), [["Ram", "favs"], ["Beatrice", null]]);
});

test("sin elegir a nadie no se borra nada, y se conservan el orden y las categorías", () => {
    const before = collection();
    const after = applyImport(before, [listed("Puck", 10), listed("Emilia", 65), listed("Rem", 0)]);
    assert.deepEqual(names(after), ["Rem", ["favs", ["Ram", "Emilia"]], "Beatrice", "Puck"]);
    assert.equal(after[1].characters[1].kakera, 65);
    // Lista sin kakera: el conocido se queda, y lo que no cambia es el mismo objeto (no se vuelve a escribir).
    assert.equal(after[0], before[0]);
    assert.equal(after[2], before[2]);
});

test("borra solo a los elegidos que siguen faltando y siguen siendo los mismos", () => {
    const [rem, favs, beatrice] = collection();
    const list = [listed("Rem", 100)];
    assert.deepEqual(names(applyImport(collection(), list, [favs.characters[0], beatrice, rem])), ["Rem", ["favs", ["Emilia"]]]);
    // El id 5 es ahora otro personaje (p. ej. tras restaurar una copia en otra pestaña).
    assert.deepEqual(names(applyImport(collection(), list, [{ ...beatrice, name: "Otra" }])), names(collection()));
});

test("deshacer recupera a los borrados en su sitio y mantiene lo importado", () => {
    const before = collection();
    const imported = applyImport(before, [listed("Emilia", 65), listed("Puck", 10)], [before[0], before[1].characters[0]]);
    const after = deleteFromGroup(deleteItem(before, 1), 2, 3);
    const restored = restoreRemoved(imported, before, after);
    assert.deepEqual(names(restored), ["Rem", ["favs", ["Ram", "Emilia"]], "Beatrice", "Puck"]);
    assert.equal(restored[1].characters[1].kakera, 65);
});
