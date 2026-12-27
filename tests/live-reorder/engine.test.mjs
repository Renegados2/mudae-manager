// verifica la tarea live-reorder
// Riesgo que cubre: el orden que se ve durante el arrastre no es el que se guarda, se guarda sin cambios o soltar fuera deja el DOM desordenado.
import { test, beforeEach } from "vitest";
import assert from "node:assert/strict";
import { enableDragSort } from "../../src/grid/dragSort.ts";
import { centerOf, makeGrid, moveThrough, order, pointer, resetDom, settle } from "../_shared/dom.mjs";

function setup() {
    const container = makeGrid([1, 2, 3, 4, 5, 6].map(id => ({ id })));
    const saves = [];
    enableDragSort(container, (id, position) => { saves.push([id, position]); });
    return { container, saves };
}

beforeEach(resetDom);

test("el orden final tras soltar es el del hueco que se veía", async () => {
    const { container, saves } = setup();
    const from = centerOf(container, 1);
    // Mitad derecha de la card 5 (fila 2, columna 2).
    const to = { x: 190, y: centerOf(container, 5).y };
    pointer("pointerdown", from.card, from);
    moveThrough([{ x: from.x + 10, y: from.y }, to]);

    const shown = order(container);
    assert.deepEqual(shown, [2, 3, 4, 5, 1, 6]);
    pointer("pointerup", document, to);
    await settle();

    assert.deepEqual(order(container), shown);
    assert.deepEqual(saves, [[1, 5]]);
});

test("si el destino no cambia, no se toca el DOM ni se guarda", async () => {
    const { container, saves } = setup();
    const from = centerOf(container, 2);
    let mutations = 0;
    new MutationObserver(records => { mutations += records.length; }).observe(container, { childList: true });

    pointer("pointerdown", from.card, from);
    // Siempre sobre su propio hueco: el destino no cambia.
    moveThrough([{ x: from.x + 10, y: from.y }, { x: from.x - 20, y: from.y + 30 }, { x: from.x + 25, y: from.y - 40 }]);
    pointer("pointerup", document, { x: from.x + 25, y: from.y - 40 });
    await settle();

    assert.equal(mutations, 0);
    assert.deepEqual(saves, []);
});

test("soltar fuera de la cuadrícula restaura el orden original y no guarda", async () => {
    const { container, saves } = setup();
    const from = centerOf(container, 1);
    pointer("pointerdown", from.card, from);
    moveThrough([{ x: from.x + 10, y: from.y }, { x: 300, y: from.y }]);
    assert.deepEqual(order(container), [2, 3, 1, 4, 5, 6]);

    moveThrough([{ x: 900, y: 50 }]);
    pointer("pointerup", document, { x: 900, y: 50 });
    await settle();

    assert.deepEqual(order(container), [1, 2, 3, 4, 5, 6]);
    assert.deepEqual(saves, []);
});
