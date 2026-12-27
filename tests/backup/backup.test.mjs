// verifica la tarea backup
// Riesgo que cubre: una copia restaurada pierde el orden o repite ids, o un archivo manipulado o dañado llega a tocar los datos.
import { test } from "vitest";
import assert from "node:assert/strict";
import { getAll, listCollections, readAll, replaceAll, update } from "../../src/data/collectionStore.ts";
import { buildBackup, parseBackup } from "../../src/domain/backup.ts";
import { addCharacters, moveCharacter } from "../../src/domain/operations.ts";

const character = (name, kakera = 1) => ({ name, kakera, imgUrl: "https://x/y" });
const content = () => [
    {
        collection: { name: "Server 1", color: "#4752c4", image: "data:image/png;base64,AAAA" },
        items: [
            { type: "character", ...character("Rem", 1884) },
            { type: "group", name: "favs", characters: [character("Ram"), character("Emilia")] },
            { type: "character", ...character("Zero Two") },
        ],
    },
    { collection: { name: "Server 2", color: "#1f7a45" }, items: [{ type: "group", name: "last", characters: [character("Rem")] }] },
];

test("guardar y restaurar conserva colecciones, orden y categorías, y los ids nunca se repiten", async () => {
    await replaceAll(parseBackup(buildBackup(content(), new Date(0))));

    // Copia de lo restaurado: tiene que ser la misma.
    const file = buildBackup(await readAll(), new Date(0));
    assert.deepEqual(JSON.parse(file), JSON.parse(buildBackup(content(), new Date(0))));

    // Lo que se añada después no puede reutilizar el id de un personaje que está dentro de una categoría.
    const [first, second] = await listCollections();
    const last = (await getAll(second.id))[0];
    await update(second.id, items => moveCharacter(items, last.characters[0].id, last.id, null));
    await update(first.id, items => addCharacters(items, ["A", "B", "C", "D", "E"].map(n => character(n))));
    const ids = (await readAll()).flatMap(c => c.items).flatMap(i => [i.id, ...(i.characters ?? []).map(c => c.id)]);
    assert.equal(new Set(ids).size, ids.length, `ids: ${ids}`);
});

test("un kakera dañado no impide restaurar la propia copia", () => {
    const [{ items }] = parseBackup(buildBackup([
        { collection: { name: "S", color: "#4752c4" }, items: [{ type: "character", name: "Rem", kakera: NaN, imgUrl: "x" }] },
    ], new Date(0)));
    assert.deepEqual(items, [{ type: "character", name: "Rem", kakera: 0, imgUrl: "" }]);
});

test("rechaza lo que no es una copia válida", () => {
    const broken = (edit) => {
        const data = JSON.parse(buildBackup(content(), new Date(0)));
        edit(data);
        return JSON.stringify(data);
    };
    const cases = [
        ["hola", "notBackup"],
        ["[]", "notBackup"],
        [broken(d => { d.version = 2; }), "newer"],
        [broken(d => { d.collections = []; }), "damaged"],
        [broken(d => { d.collections[0].items[0].imgUrl = "javascript:alert(1)"; }), "damaged"],
        [broken(d => { d.collections[0].items[1].characters[0].kakera = "1"; }), "damaged"],
        [broken(d => { d.collections[0].image = "https://x/y.png"; }), "damaged"],
        [broken(d => { d.collections[0].color = "red;}"; }), "damaged"],
        [broken(d => { delete d.collections[1].items[0].characters; }), "damaged"],
    ];
    for (const [text, problem] of cases) {
        assert.throws(() => parseBackup(text), (err) => err.problem === problem, text.slice(0, 80));
    }
});
