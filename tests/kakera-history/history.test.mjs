// verifica la tarea kakera-history
// Riesgo que cubre: el historial apunta subidas o bajadas falsas, o se pierde o se mezcla al borrar, deshacer o restaurar.
import { test } from "vitest";
import assert from "node:assert/strict";
import { deleteCollection, getAll, getHistory, listCollections, readAll, replaceAll, restoreCollection, saveCollection, update } from "../../src/data/collectionStore.ts";
import { buildBackup, parseBackup } from "../../src/domain/backup.ts";
import { importRecord, overallChanges } from "../../src/domain/history.ts";
import { applyImport } from "../../src/domain/importDiff.ts";
import { createGroup, moveCharacter } from "../../src/domain/operations.ts";
import { firstCollection } from "../_shared/db.mjs";

const list = (values) => Object.entries(values).map(([name, kakera]) => ({ name, kakera, imgUrl: "https://x/y" }));
const importList = (id, values, date, remove = []) =>
    update(id, items => applyImport(items, list(values), remove), (before, after) => importRecord(before, after, date));
const plain = ({ date, characters, kakera, added, removed, changes }) => ({ date, characters, kakera, added, removed, changes });

test("apunta solo cambios reales, y sobrevive a borrar, deshacer y a la copia de seguridad", async () => {
    const id = await firstCollection();
    await importList(id, { Rem: 100, Ram: 50, Emilia: 0 }, 1);
    await update(id, items => createGroup(items, "favs"));
    let items = await getAll(id);
    await update(id, current => moveCharacter(current, items[0].id, null, items[3].id));

    // Rem sube dentro de su categoría; sin kakera en la lista, Ram conserva el suyo; Emilia estaba a 0, así que no "sube".
    items = await importList(id, { Rem: 120, Ram: 0, Emilia: 30 }, 2);
    await importList(id, { Rem: 120 }, 3); // nada cambia: no se apunta
    await importList(id, { Rem: 110, Puck: 5 }, 4, [items.find(i => i.name === "Ram")]);

    const expected = [
        { date: 1, characters: 3, kakera: 150, added: 3, removed: 0, changes: [] },
        { date: 2, characters: 3, kakera: 200, added: 0, removed: 0, changes: [["Rem", 100, 120]] },
        { date: 4, characters: 3, kakera: 145, added: 1, removed: 1, changes: [["Rem", 120, 110]] },
    ];
    const history = await getHistory(id);
    assert.deepEqual(history.map(plain), expected);
    assert.deepEqual(overallChanges(history), [["Rem", 100, 110]]);

    // Otra colección no lo ve, y borrarla y recuperarla conserva el suyo.
    const second = await saveCollection({ name: "Server 2", color: "#4752c4" });
    assert.deepEqual(await getHistory(second), []);
    const deleted = await deleteCollection(id);
    assert.deepEqual(await getHistory(id), []);
    await restoreCollection(deleted);
    assert.deepEqual(await getHistory(id), history);

    await replaceAll(parseBackup(buildBackup(await readAll(true), new Date(0))));
    const [first] = await listCollections();
    assert.deepEqual((await getHistory(first.id)).map(plain), expected);
});

test("una copia de la versión 1, sin historial, se sigue pudiendo restaurar", () => {
    const data = JSON.parse(buildBackup([{ collection: { name: "S", color: "#4752c4" }, items: [] }], new Date(0)));
    data.version = 1;
    assert.deepEqual(parseBackup(JSON.stringify(data))[0].history, []);
});
