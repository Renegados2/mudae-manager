// verifica la tarea drop-targets
// Riesgo que cubre: mover un personaje entre dashboard y categorías lo pierde, lo duplica o toca datos cuando origen y destino coinciden.
import { test, beforeEach } from "vitest";
import assert from "node:assert/strict";
import { clearDb, countPuts, store, seedCharacters, topNames } from "../_shared/db.mjs";

const idOf = async (name) => (await store.getAll()).find(i => i.name === name).id;
const groupChars = async (name) => (await store.getAll()).find(i => i.name === name).characters.map(c => c.name);

beforeEach(async () => {
    await clearDb();
    await seedCharacters(["Rem", "Emilia", "Ram"]);
    await store.createGroup("favs");
    await store.createGroup("waifus");
});

test("moveCharacter: dashboard→categoría, categoría→categoría, categoría→dashboard; mismo origen y destino no toca nada", async () => {
    const rem = await idOf("Rem");
    const favs = await idOf("favs");
    const waifus = await idOf("waifus");

    await store.moveCharacter(rem, null, favs);
    assert.deepEqual(await topNames(), ["Emilia", "Ram", "favs", "waifus"]);
    assert.deepEqual(await groupChars("favs"), ["Rem"]);

    await store.moveCharacter(rem, favs, waifus);
    assert.deepEqual(await groupChars("favs"), []);
    assert.deepEqual(await groupChars("waifus"), ["Rem"]);
    assert.deepEqual(await topNames(), ["Emilia", "Ram", "favs", "waifus"]);

    await store.moveCharacter(rem, waifus, null);
    assert.deepEqual(await groupChars("waifus"), []);
    assert.ok((await topNames()).includes("Rem"));
    assert.equal((await store.getAll()).filter(i => i.name === "Rem").length, 1);

    const before = await store.getAll();
    const puts = await countPuts(async () => {
        await store.moveCharacter(rem, null, null);
        await store.moveCharacter(await idOf("Emilia"), favs, favs);
    });
    assert.equal(puts, 0);
    assert.deepEqual(await store.getAll(), before);
});
