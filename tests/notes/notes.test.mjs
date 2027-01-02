// verifica la tarea notes
// Riesgo que cubre: una nota se pierde sin avisar al reimportar, mover, deshacer o restaurar una copia.
import { test } from "vitest";
import assert from "node:assert/strict";
import { buildBackup, parseBackup } from "../../src/domain/backup.ts";
import { applyImport } from "../../src/domain/importDiff.ts";
import { moveCharacters, setNote } from "../../src/domain/operations.ts";

const url = "https://example.com/a.png";
const character = (id, name) => ({ type: "character", id, name, kakera: 1, imgUrl: url });
const items = [character(1, "A"), { type: "group", id: 2, name: "favs", characters: [] }, character(3, "B")];

test("la nota se conserva al mover, reimportar y copiar en un archivo", () => {
    const noted = setNote(items, 1, "no cambiar");
    assert.equal(noted[2], items[2]); // lo que no cambia es el mismo objeto

    const inside = moveCharacters(noted, [1], null, 2);
    const imported = applyImport(inside, [{ name: "A", kakera: 9, imgUrl: url }]);
    const saved = imported.find(i => i.name === "favs").characters[0];
    assert.deepEqual([saved.kakera, saved.note], [9, "no cambiar"]);

    const file = buildBackup([{ collection: { name: "c", color: "#000000" }, items: imported }], new Date(0));
    const restored = parseBackup(file)[0].items.find(i => i.name === "favs").characters[0];
    assert.equal(restored.note, "no cambiar");

    assert.equal("note" in setNote(imported, 1, "").find(i => i.name === "favs").characters[0], false);
});
