// verifica la tarea drag-engine
// Riesgo que cubre: el arrastre con puntero se dispara sin querer, no cancela bien o guarda mal (desordena la colección en silencio).
import { test, beforeEach } from "vitest";
import assert from "node:assert/strict";
import { enableDragSort } from "../../src/grid/dragSort.ts";
import { centerOf, flushFrames, makeGrid, moveThrough, order, pointer, resetDom, settle } from "../_shared/dom.mjs";

const items = [1, 2, 3, 4, 5, 6].map(id => ({ id }));

/** Cuadrícula con arrastre; `saves` registra cada llamada a onReorder. */
function setup(onReorder = () => {}) {
    const container = makeGrid(items);
    const saves = [];
    enableDragSort(container, (id, position) => { saves.push([id, position]); return onReorder(id, position); });
    return { container, saves };
}

/** Arrastra la card 1 hasta la mitad derecha de la card 3 (queda detrás de ella: orden 2,3,1,…). */
function dragOneAfterThree(container) {
    const from = centerOf(container, 1);
    pointer("pointerdown", from.card, from);
    moveThrough([{ x: from.x + 10, y: from.y }, { x: 300, y: from.y }]);
}

beforeEach(resetDom);

test("un clic sin mover no arrastra y la card sigue recibiendo el clic", async () => {
    const { container, saves } = setup();
    const { card, x, y } = centerOf(container, 1);
    let clicks = 0;
    card.addEventListener("click", () => clicks++);

    pointer("pointerdown", card, { x, y });
    pointer("pointerup", card, { x, y });
    card.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
    flushFrames();
    await settle();

    assert.equal(clicks, 1);
    assert.equal(document.querySelector(".drag-ghost"), null);
    assert.deepEqual(order(container), [1, 2, 3, 4, 5, 6]);
    assert.deepEqual(saves, []);
});

test("el arrastre no empieza hasta superar el umbral de 6 px", () => {
    const { container } = setup();
    const { card, x, y } = centerOf(container, 1);

    pointer("pointerdown", card, { x, y });
    moveThrough([{ x: x + 5, y }]);
    assert.equal(document.querySelector(".drag-ghost"), null, "5 px no bastan");
    assert.equal(card.classList.contains("is-drag-hole"), false);

    moveThrough([{ x: x + 7, y }]);
    assert.ok(document.querySelector(".drag-ghost"), "7 px sí");
    assert.ok(card.classList.contains("is-drag-hole"));
});

test("Esc durante el arrastre restaura el orden y no guarda nada", async () => {
    const { container, saves } = setup();
    dragOneAfterThree(container);
    assert.deepEqual(order(container), [2, 3, 1, 4, 5, 6], "el hueco ya se había movido");

    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
    await settle();

    assert.deepEqual(order(container), [1, 2, 3, 4, 5, 6]);
    assert.deepEqual(saves, []);
    assert.equal(document.querySelector(".drag-ghost"), null);
});

test("soltar guarda una sola vez con la posición correcta", async () => {
    const { container, saves } = setup();
    dragOneAfterThree(container);
    pointer("pointerup", document, { x: 300, y: 270 });
    await settle();

    assert.deepEqual(saves, [[1, 3]]);
    assert.deepEqual(order(container), [2, 3, 1, 4, 5, 6]);
});

test("si el guardado falla, se revierte el orden del DOM", async () => {
    const { container, saves } = setup(() => Promise.reject(new Error("DB caída")));
    const silence = console.error;
    console.error = () => {};
    try {
        dragOneAfterThree(container);
        pointer("pointerup", document, { x: 300, y: 270 });
        await settle();
    } finally {
        console.error = silence;
    }

    assert.equal(saves.length, 1);
    assert.deepEqual(order(container), [1, 2, 3, 4, 5, 6]);
});
