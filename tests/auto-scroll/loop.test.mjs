// verifica la tarea auto-scroll
// Riesgo que cubre: el bucle de auto-scroll sigue vivo tras soltar, cancelar o perder el foco (la página se desplaza sola).
import { test } from "vitest";
import assert from "node:assert/strict";
import { enableDragSort } from "../../src/grid/dragSort.ts";
import { centerOf, flushFrames, makeGrid, moveThrough, pendingFrames, pointer, resetDom, settle } from "../_shared/dom.mjs";

test("el bucle de auto-scroll se detiene al soltar, al cancelar con Esc y al perder el foco", async () => {
    const endings = {
        soltar: () => pointer("pointerup", document, { x: 50, y: window.innerHeight - 5 }),
        Esc: () => document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true })),
        blur: () => window.dispatchEvent(new Event("blur")),
    };

    for (const [name, end] of Object.entries(endings)) {
        resetDom();
        globalThis.__setScrollY(0);
        globalThis.__maxScrollY = 5000; // hay página por debajo: el bucle no se para solo
        const container = makeGrid([1, 2, 3, 4, 5, 6].map(id => ({ id })));
        enableDragSort(container, () => {});

        const from = centerOf(container, 1);
        pointer("pointerdown", from.card, from);
        moveThrough([{ x: from.x + 10, y: from.y }, { x: 50, y: window.innerHeight - 5 }]);
        flushFrames(3);
        assert.ok(window.scrollY > 0, `${name}: el auto-scroll se movió`);
        assert.ok(pendingFrames() > 0, `${name}: el bucle seguía activo`);

        end();
        await settle();
        assert.equal(pendingFrames(), 0, `${name}: no queda ningún requestAnimationFrame`);
        const y = window.scrollY;
        flushFrames(3);
        assert.equal(window.scrollY, y, `${name}: ya no se desplaza`);
    }
});
