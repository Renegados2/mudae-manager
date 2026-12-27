// verifica la tarea move-position
// Riesgo que cubre: un error en changePosition / changePositionInGroup desordena la colección entera sin avisar (huecos, duplicados, items de más tocados).
import { test, beforeEach } from "vitest";
import assert from "node:assert/strict";
import { clearDb, countPuts, dao, seedCharacters } from "../_shared/db.mjs";

const LETTERS = ["A", "B", "C", "D", "E"];

/** Estado en DB: nombres en orden y posiciones, de primer nivel y de la categoría "g". */
async function state() {
    const all = await dao.getAll();
    const group = all.find(i => i.type === "group" && i.name === "g");
    return {
        top: all.filter(i => i.name !== "g").map(i => i.name),
        topPositions: all.map(i => i.position),
        inGroup: group ? group.characters.map(c => c.name) : [],
        groupPositions: group ? group.characters.map(c => c.position) : [],
    };
}

const consecutive = (positions) => positions.every((p, i) => p === i + 1);

/** Personajes A..E en el dashboard y A..E (ids 101..105) dentro de la categoría "g" (que queda la última). */
async function seed(names = LETTERS) {
    await seedCharacters(names);
    await dao.save({
        type: "group", name: "g",
        characters: LETTERS.map((name, i) => ({ id: 101 + i, name, kakera: 1, imgUrl: "x", position: i + 1 })),
    });
    const all = await dao.getAll();
    return {
        id: (name) => all.find(i => i.name === name && i.type === "character").id,
        gid: all.find(i => i.name === "g").id,
        cid: (name) => 101 + LETTERS.indexOf(name),
    };
}

/** Mueve `name` en el dashboard y dentro de la categoría a la misma posición. */
async function moveBoth(ids, name, pos) {
    await dao.changePosition(ids.id(name), pos);
    await dao.changePositionInGroup(ids.gid, ids.cid(name), pos);
}

beforeEach(clearDb);

test("subir un item", async () => {
    const ids = await seed();
    await moveBoth(ids, "E", 2);
    const s = await state();
    assert.deepEqual(s.top, ["A", "E", "B", "C", "D"]);
    assert.deepEqual(s.inGroup, ["A", "E", "B", "C", "D"]);
    assert.ok(consecutive(s.topPositions) && consecutive(s.groupPositions));
});

test("bajar un item", async () => {
    const ids = await seed();
    await moveBoth(ids, "B", 4);
    const s = await state();
    assert.deepEqual(s.top, ["A", "C", "D", "B", "E"]);
    assert.deepEqual(s.inGroup, ["A", "C", "D", "B", "E"]);
    assert.ok(consecutive(s.topPositions) && consecutive(s.groupPositions));
});

test("al principio y al final", async () => {
    const ids = await seed();
    await moveBoth(ids, "D", 1);
    let s = await state();
    assert.deepEqual(s.top, ["D", "A", "B", "C", "E"]);
    assert.deepEqual(s.inGroup, ["D", "A", "B", "C", "E"]);

    await dao.changePosition(ids.id("D"), 6); // 6 items de primer nivel (la categoría es el 6.º)
    await dao.changePositionInGroup(ids.gid, ids.cid("D"), 5);
    s = await state();
    assert.deepEqual(s.top, ["A", "B", "C", "E", "D"]);
    assert.equal((await dao.getAll()).at(-1).name, "D");
    assert.deepEqual(s.inGroup, ["A", "B", "C", "E", "D"]);
    assert.ok(consecutive(s.topPositions) && consecutive(s.groupPositions));
});

test("una posición fuera de rango se ajusta a los límites", async () => {
    const ids = await seed();
    await moveBoth(ids, "C", 0);
    let s = await state();
    assert.deepEqual(s.top, ["C", "A", "B", "D", "E"]);
    assert.deepEqual(s.inGroup, ["C", "A", "B", "D", "E"]);

    await moveBoth(ids, "C", 999);
    s = await state();
    assert.equal((await dao.getAll()).at(-1).name, "C");
    assert.deepEqual(s.inGroup, ["A", "B", "D", "E", "C"]);

    await moveBoth(ids, "C", -5);
    s = await state();
    assert.deepEqual(s.top, ["C", "A", "B", "D", "E"]);
    assert.deepEqual(s.inGroup, ["C", "A", "B", "D", "E"]);
    assert.ok(consecutive(s.topPositions) && consecutive(s.groupPositions));
});

test("misma posición no escribe nada", async () => {
    const ids = await seed();
    const before = await dao.getAll();
    const puts = await countPuts(() => moveBoth(ids, "C", 3));
    assert.equal(puts, 0);
    assert.deepEqual(await dao.getAll(), before);
});

test("tras varios movimientos seguidos las posiciones siguen consecutivas desde 1, sin huecos ni duplicados", async () => {
    const names = Array.from({ length: 12 }, (_, i) => `N${i + 1}`);
    const ids = await seed(names);
    const model = [...names, "g"];
    const groupModel = [...LETTERS];
    const moves = [["N12", 1], ["N1", 13], ["N5", 7], ["N7", 2], ["N3", 3], ["N9", 40], ["N2", 0], ["N10", 6]];

    // La mitad seguidas sin esperar (como dos arrastres rápidos), la otra mitad una a una.
    const calls = [];
    for (const [i, [name, pos]] of moves.entries()) {
        const target = Math.min(Math.max(pos, 1), model.length);
        model.splice(model.indexOf(name), 1);
        model.splice(target - 1, 0, name);
        const call = dao.changePosition(ids.id(name), pos);
        if (i % 2 === 0) calls.push(call); else { await Promise.all(calls.splice(0)); await call; }
    }
    await Promise.all(calls);
    for (const [name, pos] of [["E", 1], ["A", 4], ["C", 2], ["E", 5]]) {
        groupModel.splice(groupModel.indexOf(name), 1);
        groupModel.splice(pos - 1, 0, name);
        await dao.changePositionInGroup(ids.gid, ids.cid(name), pos);
    }

    const all = await dao.getAll();
    assert.deepEqual(all.map(i => i.name), model);
    assert.ok(consecutive(all.map(i => i.position)), `posiciones: ${all.map(i => i.position)}`);
    const s = await state();
    assert.deepEqual(s.inGroup, groupModel);
    assert.ok(consecutive(s.groupPositions));
});

test("solo se escriben los items del rango afectado", async () => {
    const names = Array.from({ length: 10 }, (_, i) => `N${i + 1}`);
    const ids = await seed(names);

    // N8 (posición 8) a la 6: se desplazan N6 y N7, más el propio N8.
    assert.equal(await countPuts(() => dao.changePosition(ids.id("N8"), 6)), 3);
    // N2 a la 4: se desplazan N3 y N4, más N2.
    assert.equal(await countPuts(() => dao.changePosition(ids.id("N2"), 4)), 3);
    // Dentro de una categoría: una sola escritura (el grupo).
    assert.equal(await countPuts(() => dao.changePositionInGroup(ids.gid, ids.cid("D"), 1)), 1);
    assert.ok(consecutive((await dao.getAll()).map(i => i.position)));
});

test("con categorías mezcladas entre personajes, el orden de los demás items no cambia", async () => {
    await seedCharacters(["A"]);
    await dao.createGroup("G1");
    await seedCharacters(["B"]);
    await dao.createGroup("G2");
    await seedCharacters(["C", "D"]);
    const all = await dao.getAll();
    const g1 = all.find(i => i.name === "G1").id;
    await dao.addCharacterToGroup(all.find(i => i.name === "D").id, g1);
    const before = await dao.getAll();
    assert.deepEqual(before.map(i => i.name), ["A", "G1", "B", "G2", "C"]);

    await dao.changePosition(before.find(i => i.name === "C").id, 2);
    let after = await dao.getAll();
    assert.deepEqual(after.map(i => i.name), ["A", "C", "G1", "B", "G2"]);
    await dao.changePosition(after.find(i => i.name === "G1").id, 5);
    after = await dao.getAll();
    assert.deepEqual(after.map(i => i.name), ["A", "C", "B", "G2", "G1"]);
    assert.ok(consecutive(after.map(i => i.position)));
    assert.deepEqual(after.find(i => i.name === "G1").characters.map(c => c.name), ["D"]);
});
