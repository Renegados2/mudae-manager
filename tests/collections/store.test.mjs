// verifica la tarea collections
// Riesgo que cubre: un cambio toca otra colección, un fallo deja los datos a medias, o borrar y deshacer pierde algo.
import { test } from "vitest";
import assert from "node:assert/strict";
import { deleteCollection, getAll, listCollections, restoreCollection, saveCollection, update } from "../../src/data/collectionStore.ts";
import { addCharacters, createGroup, moveCharacter } from "../../src/domain/operations.ts";
import { firstCollection } from "../_shared/db.mjs";

const characters = (...names) => names.map(name => ({ name, kakera: 1, imgUrl: "https://x/y" }));

test("cada colección es independiente, los fallos no guardan nada y borrar se puede deshacer", async () => {
    const first = await firstCollection();
    const second = await saveCollection({ name: "Server 2", color: "#4752c4" });
    await update(first, items => addCharacters(items, characters("Rem", "Ram")));
    await update(second, items => createGroup(addCharacters(items, characters("Rem", "Emilia")), "favs"));

    // El mismo personaje está en las dos; moverlo en una no toca la otra.
    const inSecond = await getAll(second);
    await update(second, items => moveCharacter(items, inSecond[0].id, null, inSecond[2].id));
    assert.deepEqual((await getAll(first)).map(i => i.name), ["Rem", "Ram"]);
    assert.deepEqual((await getAll(second)).map(i => [i.name, i.position]), [["Emilia", 1], ["favs", 2]]);

    // Un personaje de otra colección no se encuentra, y el cambio que falla no deja nada a medias.
    const before = await getAll(first);
    await assert.rejects(update(first, items => moveCharacter(items, inSecond[1].id, null, 999)));
    await assert.rejects(update(first, items => moveCharacter(items.slice(1), before[1].id, null, 999)));
    assert.deepEqual(await getAll(first), before);

    const content = await getAll(second);
    const deleted = await deleteCollection(second);
    assert.deepEqual((await listCollections()).map(c => c.id), [first]);
    assert.deepEqual(await getAll(first), before);
    await assert.rejects(update(second, items => items), "una colección borrada no admite cambios");
    await assert.rejects(deleteCollection(first), "la única colección no se borra");

    await restoreCollection(deleted);
    assert.deepEqual(await getAll(second), content);
});
