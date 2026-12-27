// verifica la tarea drop-targets
// Riesgo que cubre: un personaje entra en una categoría cuando se quería reordenar (o al revés), o una categoría acaba "dentro" de otra.
import { test } from "vitest";
import assert from "node:assert/strict";
import { cardZone, resolveDrop } from "../../src/grid/dropZone.ts";

test("borde/centro: el 40 % central (límites incluidos) es entrar; los bordes reordenan", () => {
    const rect = { left: 0, top: 0, width: 200, height: 280 }; // 30 % = 60, 70 % = 140
    assert.equal(cardZone(rect, 59.99), "before");
    assert.equal(cardZone(rect, 60), "into");
    assert.equal(cardZone(rect, 100), "into");
    assert.equal(cardZone(rect, 140), "into");
    assert.equal(cardZone(rect, 140.01), "after");

    // Personaje sobre una categoría: el centro entra; los bordes reordenan sin zona muerta extra.
    const cards = [
        { id: 1, type: "character", rect: { left: 0, top: 0, width: 200, height: 280 } },
        { id: 2, type: "group", rect: { left: 210, top: 0, width: 200, height: 280 } },
    ];
    assert.deepEqual(resolveDrop(cards, 210 + 60, 100, 1, "character"), { kind: "into", targetId: 2 });
    assert.deepEqual(resolveDrop(cards, 210 + 59, 100, 1, "character"), { kind: "reorder", targetId: 2, after: false });
    assert.deepEqual(resolveDrop(cards, 210 + 141, 100, 1, "character"), { kind: "reorder", targetId: 2, after: true });
});

test("una categoría arrastrada nunca entra en otra categoría", () => {
    const cards = [
        { id: 1, type: "group", rect: { left: 0, top: 0, width: 200, height: 280 } },
        { id: 2, type: "group", rect: { left: 210, top: 0, width: 200, height: 280 } },
    ];
    for (let x = 210; x <= 410; x += 5) {
        assert.notEqual(resolveDrop(cards, x, 100, 1, "group").kind, "into", `x=${x}`);
    }
});
