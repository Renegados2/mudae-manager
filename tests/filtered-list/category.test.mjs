// verifica la tarea filtered-list (pegar una lista filtrada y moverla a una categoría)
// Riesgo que cubre: se mueve a quien no sale en la lista, se pierde un personaje o Deshacer no lo devuelve a su sitio.
import { test } from "vitest";
import assert from "node:assert/strict";
import { gatherInCategory, matchForCategory, restoreGathered } from "../../src/domain/operations.ts";

const saved = (id, name, position) => ({ id, name, kakera: 1, imgUrl: "x", position });
const collection = () => [
    { ...saved(1, "Rem", 1), type: "character" },
    { id: 2, type: "group", name: "favs", position: 2, characters: [saved(3, "Ram", 1), saved(4, "Emilia", 2)] },
    { id: 5, type: "group", name: "zero", position: 3, characters: [saved(6, "Puck", 1)] },
    { ...saved(7, "Beatrice", 4), type: "character" },
];
const names = (items) => items.map(i => i.type === "group" ? [i.name, i.characters.map(c => c.name)] : i.name);
const list = ["Beatrice", "Emilia", "Rem", "Puck", "Otto"];

test("mueve solo a los de la lista, desde donde estén, y avisa de los que faltan", () => {
    const { ids, missing } = matchForCategory(collection(), list, 5);
    assert.deepEqual(missing, ["Otto"]);
    const after = gatherInCategory(collection(), ids, 5);
    assert.deepEqual(names(after), [["favs", ["Ram"]], ["zero", ["Puck", "Rem", "Emilia", "Beatrice"]]]);
});

test("deshacer los devuelve a su sitio sin recuperar lo borrado después", () => {
    const before = collection();
    const { ids } = matchForCategory(before, list, 5);
    const after = gatherInCategory(before, ids, 5);
    assert.deepEqual(names(restoreGathered(after, before, ids)), names(before));
    const [favs, zero] = after;
    const withoutRem = [favs, { ...zero, characters: zero.characters.filter(c => c.name !== "Rem") }];
    assert.deepEqual(names(restoreGathered(withoutRem, before, ids)), [["favs", ["Ram", "Emilia"]], ["zero", ["Puck"]], "Beatrice"]);
});
