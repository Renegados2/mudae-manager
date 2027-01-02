// verifica la tarea sort-changes
// Riesgo que cubre: un comando corto que deja Discord en otro orden, sin que la web pueda notarlo ni Mudae deshacerlo.
import { test } from "vitest";
import assert from "node:assert/strict";
import { listCollections, saveCollection, saveDiscordOrder } from "../../src/data/collectionStore.ts";
import { buildChangeCommands, orderAfterImport } from "../../src/domain/sortCommand.ts";

/** Lo que hace Mudae: `$sm` pone al principio, `$smpos` detrás del primero que nombra. */
function send(harem, commands) {
    for (const command of commands) {
        const at = command.indexOf(" ");
        const names = command.slice(at + 1).split("$");
        const anchor = command.startsWith("$smpos ") ? names.shift() : null;
        const rest = harem.filter(name => !names.includes(name));
        if (anchor !== null) assert.ok(rest.includes(anchor), `la referencia ${anchor} no está`);
        rest.splice(anchor === null ? 0 : rest.indexOf(anchor) + 1, 0, ...names);
        harem = rest;
    }
    return harem;
}

test("un solo cambio da un comando corto", () => {
    const known = ["Toothless", "Hiccup", "Drago Bludvist", "Astrid"];
    assert.deepEqual(buildChangeCommands(known, ["Toothless", "Drago Bludvist", "Hiccup", "Astrid"]), ["$smpos Toothless$Drago Bludvist"]);
    assert.deepEqual(buildChangeCommands(known, ["Astrid", "Toothless", "Hiccup", "Drago Bludvist"]), ["$sm Astrid"]);
    assert.deepEqual(buildChangeCommands(known, known), []);
    assert.equal(buildChangeCommands(known, ["Rem", "Rem"]), null);
});

test("los comandos cortos dejan Discord en el orden pedido", () => {
    let seed = 7;
    const random = (n) => (seed = (seed * 48271) % 2147483647) % n;
    let used = 0;
    for (let round = 0; round < 400; round++) {
        // En Discord hay quien la web no conoce (Z), y en la web hay nuevos cuya posición no se sabe (N).
        const harem = Array.from({ length: 40 }, (_, i) => `${i % 9 === 8 ? "Z" : i % 13 === 5 ? "N" : "C"}${i}`);
        const known = harem.filter(name => name[0] === "C");
        const target = harem.filter(name => name[0] !== "Z");
        for (let move = random(6); move >= 0; move--) {
            const [moved] = target.splice(random(target.length), 1);
            target.splice(random(target.length + 1), 0, moved);
        }
        if (round % 3 === 0) target.splice(random(target.length), 1); // borrado solo en la web
        const commands = buildChangeCommands(known, target, 60);
        if (commands === null) continue;
        used++;
        assert.ok(commands.every(command => command.length <= 60));
        assert.deepEqual(send(harem, commands).filter(name => target.includes(name)), target);
    }
    assert.ok(used > 100, `solo ${used} casos usaron el comando corto`);
});

test("importar solo da por bueno el orden de una lista completa y sin ordenar", () => {
    const list = (...pairs) => pairs.map(([name, kakera]) => ({ name, kakera, imgUrl: "" }));
    const mixed = list(["Rem", 5], ["Ram", 9], ["Emilia", 7]);
    const previous = { known: ["Ram", "Rem"], copied: ["Rem", "Ram"] };
    assert.deepEqual(orderAfterImport(previous, ["Ram", "Rem"], mixed), { known: ["Rem", "Ram", "Emilia"] });
    assert.equal(orderAfterImport(previous, ["Ram", "Rem", "Beatrice"], mixed), previous);
    assert.deepEqual(orderAfterImport(previous, ["Ram", "Rem"], list(["Rem", 9], ["Ram", 5])), {});
    assert.deepEqual(orderAfterImport({ known: ["Rem", "Ram"] }, ["Ram", "Rem"], list(["Rem", 9], ["Ram", 5])), { known: ["Rem", "Ram"] });
});

test("editar la colección no pisa el orden de Discord", async () => {
    const [stale] = await listCollections();
    await saveDiscordOrder(stale.id, { known: ["Rem"] });
    await saveCollection({ ...stale, name: "Server" });
    const [saved] = await listCollections();
    assert.deepEqual([saved.name, saved.discordOrder], ["Server", { known: ["Rem"] }]);
});
