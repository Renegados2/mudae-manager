// verifica la tarea drop-targets
// Riesgo que cubre: soltar sobre "Characters" un personaje que ya está en el dashboard lo mueve o lo reordena sin querer.
import { test } from "vitest";
import assert from "node:assert/strict";
import { mountChannelList } from "../../src/components/sidebarChannels/sidebarChannels.ts";
import { DATA_CHANGED_EVENT } from "../../src/app/channels.ts";
import { DRAG_DROP_EVENT } from "../../src/grid/dragSort.ts";
import { clearDb, dao, seedCharacters } from "../_shared/db.mjs";
import { settle } from "../_shared/dom.mjs";

test("soltar sobre «Characters» desde el dashboard no hace nada", async () => {
    await clearDb();
    await seedCharacters(["Rem", "Emilia"]);
    await dao.createGroup("favs");

    const grid = document.createElement("div");
    grid.id = "character-card-container";
    const nav = document.createElement("nav");
    const home = document.createElement("a");
    home.className = "nav-item";
    home.setAttribute("href", "index.html");
    home.getBoundingClientRect = () => ({ left: 0, top: 0, right: 200, bottom: 40, width: 200, height: 40 });
    nav.getBoundingClientRect = () => ({ left: 0, top: 0, right: 240, bottom: 600, width: 240, height: 600 });
    nav.appendChild(home);
    document.body.append(nav, grid);
    mountChannelList(nav);
    await settle();

    const before = await dao.getAll();
    let repaints = 0;
    document.addEventListener(DATA_CHANGED_EVENT, () => repaints++);
    const rem = before.find(i => i.name === "Rem");
    const ev = new CustomEvent(DRAG_DROP_EVENT, {
        bubbles: true, cancelable: true,
        detail: { x: 20, y: 20, id: rem.id, groupId: null, itemType: "character", intoGroupId: null },
    });
    grid.dispatchEvent(ev);
    await settle();

    assert.equal(ev.defaultPrevented, false, "la barra lateral no lo atiende: la cuadrícula decide (y fuera de ella no guarda)");
    assert.equal(repaints, 0);
    assert.deepEqual(await dao.getAll(), before);
});
