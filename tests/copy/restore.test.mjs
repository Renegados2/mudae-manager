// verifica la tarea copy
// Riesgo que cubre: Deshacer una copia borra personajes que ya estaban o no devuelve a su sitio los que se metieron en la categoría.
import { test } from "vitest";
import assert from "node:assert/strict";
import { addCharacters, createGroup, moveCharacters, restoreCopied } from "../../src/domain/operations.ts";

const top = (id, name) => ({ type: "character", id, name, kakera: 1, imgUrl: "x" });
const shape = (items) => items.map(i => i.type === "group" ? `${i.name}(${i.characters.map(c => c.name)})` : i.name);

test("quita lo copiado y la categoría creada, y deja el resto donde estaba", () => {
    const before = [top(1, "A"), top(2, "B"), top(3, "C")];
    // Lo que guarda el almacén: la categoría y el personaje nuevo reciben id.
    const added = addCharacters(createGroup(before, "favs"), [{ name: "New", kakera: 1, imgUrl: "x" }, before[1]])
        .map((i, n) => i.id === undefined ? { ...i, id: 10 + n } : i);
    const after = moveCharacters(added, [2, added.find(i => i.name === "New").id], null, added.find(i => i.name === "favs").id);
    assert.deepEqual(shape(after), ["A", "C", "favs(B,New)"]);
    assert.deepEqual(shape(restoreCopied(after, before, after)), ["A", "B", "C"]);
});
