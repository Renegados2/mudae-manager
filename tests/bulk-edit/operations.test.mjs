// verifica la tarea bulk-edit
// Riesgo que cubre: mover, ordenar o deshacer muchos personajes a la vez pierde alguno, desordena la colección o mueve las categorías.
import { test } from "vitest";
import assert from "node:assert/strict";
import { deleteItems, moveCharacters, moveItem, renameGroup, restoreOrder, restoreRemoved, sortItems } from "../../src/domain/operations.ts";

const character = (id, name, kakera = 1) => ({ id, name, kakera, imgUrl: "x" });
const top = (id, name, kakera) => ({ type: "character", ...character(id, name, kakera) });
const group = (id, name, ...characters) => ({ type: "group", id, name, characters: characters.map((c, i) => ({ ...c, position: i + 1 })) });
/** "A", "favs(X,Y)", … en orden. */
const shape = (items) => items.map(i => i.type === "group" ? `${i.name}(${i.characters.map(c => c.name)})` : i.name);

const by = (key, descending, categories = "keep", inside = false) => ({ by: key, descending, categories, inside });
const KAKERA = by("kakera", true);

const before = [
    top(1, "b", 10), top(2, "Á", 30),
    group(3, "favs", character(11, "Z", 5), character(12, "Y", 50), character(13, "X", 5)),
    top(4, "C", 20), top(5, "a10", 30), top(6, "a9", NaN),
];

test("mover varios conserva su orden, sin importar en qué orden se eligieron", () => {
    const into = moveCharacters(before, [4, 1], null, 3);
    assert.deepEqual(shape(into), ["Á", "favs(Z,Y,X,b,C)", "a10", "a9"]);
    const favs = into.find(i => i.id === 3);
    assert.deepEqual(favs.characters.map(c => c.position), [1, 2, 3, 4, 5]);
    assert.ok(favs.characters.every(c => !("type" in c)));

    const out = moveCharacters(before, [13, 11], 3, null);
    assert.deepEqual(shape(out), ["b", "Á", "favs(Y)", "Z", "X", "C", "a10", "a9"]);
    assert.ok(out.every(i => i.type));
});

test("si falta alguno, o se cuela una categoría, no se mueve nada", () => {
    assert.throws(() => moveCharacters(before, [1, 99], null, 3));
    assert.throws(() => moveCharacters([...before, group(7, "g")], [1, 7], null, 3));
});

test("borrar varios y deshacer los devuelve todos a su sitio", () => {
    for (const [ids, groupId] of [[[1, 2, 5], null], [[11, 12], 3]]) {
        const after = deleteItems(before, ids, groupId);
        assert.deepEqual(shape(restoreRemoved(after, before, after)), shape(before));
    }
});

test("ordenar deja las categorías en su puesto y respeta los empates", () => {
    assert.deepEqual(shape(sortItems(before, null, KAKERA)), ["Á", "a10", "favs(Z,Y,X)", "C", "b", "a9"]);
    assert.deepEqual(shape(sortItems(before, null, by("name", false))), ["Á", "a9", "favs(Z,Y,X)", "a10", "b", "C"]);
    const inside = sortItems(before, 3, KAKERA);
    assert.deepEqual(shape(inside), ["b", "Á", "favs(Y,Z,X)", "C", "a10", "a9"]);
    assert.deepEqual(inside[2].characters.map(c => c.position), [1, 2, 3]);
    assert.equal(inside[0], before[0]); // lo que no cambia es el mismo objeto
});

test("deshacer el orden recupera el anterior y respeta lo que cambió después", () => {
    const sorted = sortItems(before, null, KAKERA);
    assert.deepEqual(shape(restoreOrder(sorted, before, null, KAKERA)), shape(before));
    const inside = sortItems(before, 3, KAKERA);
    assert.deepEqual(shape(restoreOrder(inside, before, 3, KAKERA)), shape(before));

    // Después: uno entra en la categoría, la categoría pasa al principio y se importa uno nuevo.
    const later = [...moveItem(moveCharacters(sorted, [2], null, 3), 3, 1), top(9, "New")];
    assert.deepEqual(shape(restoreOrder(later, before, null, KAKERA)), ["favs(Z,Y,X,Á)", "b", "C", "a10", "a9", "New"]);
});

test("las categorías se ordenan con los personajes, delante o detrás, y se puede deshacer", () => {
    const items = [...before, group(7, "Ab", character(21, "P", 15), character(22, "Q", 10))];
    const cases = [
        [by("kakera", true, "mixed"), ["favs(Z,Y,X)", "Á", "a10", "Ab(P,Q)", "C", "b", "a9"]],
        [by("kakera", false, "mixed"), ["a9", "b", "C", "Ab(P,Q)", "Á", "a10", "favs(Z,Y,X)"]],
        [by("name", true, "first"), ["favs(Z,Y,X)", "Ab(P,Q)", "C", "b", "a10", "a9", "Á"]],
        [by("name", false, "last", true), ["Á", "a9", "a10", "b", "C", "Ab(P,Q)", "favs(X,Y,Z)"]],
        [by("kakera", false, "keep", true), ["a9", "b", "favs(Z,X,Y)", "C", "Á", "a10", "Ab(Q,P)"]],
    ];
    for (const [options, expected] of cases) {
        const sorted = sortItems(items, null, options);
        assert.deepEqual(shape(sorted), expected);
        assert.deepEqual(shape(restoreOrder(sorted, items, null, options)), shape(items));
    }
});

test("renombrar una categoría solo la cambia a ella y no admite un nombre que ya existe", () => {
    const after = renameGroup(before, 3, "top");
    assert.deepEqual(shape(after), ["b", "Á", "top(Z,Y,X)", "C", "a10", "a9"]);
    assert.ok(after.every((item, i) => item.id === 3 || item === before[i]));
    assert.throws(() => renameGroup(before, 3, "C"));
    assert.ok(renameGroup(before, 3, "favs").every((item, i) => item === before[i]));
});
