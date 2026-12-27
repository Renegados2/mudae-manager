// verifica la tarea drag-engine
// Riesgo que cubre: al reescribir el arrastre se rompe el modo «agarrar» con teclado (reordenar sin ratón deja de guardar o guarda varias veces).
import { test } from "vitest";
import assert from "node:assert/strict";
import { enableDragSort } from "../../src/grid/dragSort.ts";
import { cardsOf, makeGrid, order, settle } from "../_shared/dom.mjs";

const key = (target, k) => target.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true }));

test("modo teclado: Espacio agarra, → mueve, Espacio suelta y guarda una vez", async () => {
    const container = makeGrid([1, 2, 3, 4].map(id => ({ id })));
    const saves = [];
    enableDragSort(container, (id, position) => { saves.push([id, position]); });
    const card = cardsOf(container)[0];
    card.focus();

    key(card, " ");
    assert.ok(card.classList.contains("is-grabbed"));
    key(card, "ArrowRight");
    key(card, "ArrowRight");
    assert.deepEqual(order(container), [2, 3, 1, 4]);
    key(card, " ");
    await settle();

    assert.equal(card.classList.contains("is-grabbed"), false);
    assert.deepEqual(saves, [[1, 3]]);
});
