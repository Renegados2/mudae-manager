// verifica la tarea drop-targets
// Riesgo que cubre: mover un personaje entre dashboard y categorías lo pierde, lo duplica o toca datos cuando origen y destino coinciden.
import { test, beforeEach } from "vitest";
import assert from "node:assert/strict";
import { moveCharacter } from "../../src/app/moveCharacter.ts";
import { clearDb, countPuts, dao, seedCharacters, topNames } from "../_shared/db.mjs";

const idOf = async (name) => (await dao.getAll()).find(i => i.name === name).id;
const groupChars = async (name) => (await dao.getAll()).find(i => i.name === name).characters.map(c => c.name);

beforeEach(async () => {
    await clearDb();
    await seedCharacters(["Rem", "Emilia", "Ram"]);
    await dao.createGroup("favs");
    await dao.createGroup("waifus");
});

test("moveCharacter: dashboard→categoría, categoría→categoría, categoría→dashboard; mismo origen y destino no toca nada", async () => {
    const rem = await idOf("Rem");
    const favs = await idOf("favs");
    const waifus = await idOf("waifus");

    await moveCharacter(dao, rem, null, favs);
    assert.deepEqual(await topNames(), ["Emilia", "Ram", "favs", "waifus"]);
    assert.deepEqual(await groupChars("favs"), ["Rem"]);

    await moveCharacter(dao, rem, favs, waifus);
    assert.deepEqual(await groupChars("favs"), []);
    assert.deepEqual(await groupChars("waifus"), ["Rem"]);
    assert.deepEqual(await topNames(), ["Emilia", "Ram", "favs", "waifus"]);

    await moveCharacter(dao, rem, waifus, null);
    assert.deepEqual(await groupChars("waifus"), []);
    assert.ok((await topNames()).includes("Rem"));
    assert.equal((await dao.getAll()).filter(i => i.name === "Rem").length, 1);

    const before = await dao.getAll();
    const puts = await countPuts(async () => {
        await moveCharacter(dao, rem, null, null);
        await moveCharacter(dao, await idOf("Emilia"), favs, favs);
    });
    assert.equal(puts, 0);
    assert.deepEqual(await dao.getAll(), before);
});
