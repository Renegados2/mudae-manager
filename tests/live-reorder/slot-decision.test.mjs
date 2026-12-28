// verifica la tarea live-reorder
// Riesgo que cubre: el hueco parpadea entre dos destinos o cae en la fila equivocada en los finales de fila (se suelta donde no se quería).
import { test } from "vitest";
import assert from "node:assert/strict";
import { resolveDrop } from "../../src/grid/dropZone.ts";

// Dos filas de 3 cards de 100×140 con 10 px de separación; la card 9 (arrastrada) es el hueco, en la fila 2.
const at = (id, col, row) => ({ id, type: "character", rect: { left: col * 110, top: row * 150, width: 100, height: 140 } });
const cards = [at(1, 0, 0), at(2, 1, 0), at(3, 2, 0), at(4, 0, 1), at(9, 1, 1)];

test("histéresis: cerca de la mitad de una card de la misma fila el destino no cambia", () => {
    const y = 70;
    // Mitad de la card 2 = 160. Pequeños movimientos alrededor no deciden nada.
    for (const x of [156, 158, 160, 162, 164]) {
        assert.deepEqual(resolveDrop(cards, x, y, 1, "character"), { kind: "none" }, `x=${x}`);
    }
    // Hay que pasar claramente la mitad.
    assert.deepEqual(resolveDrop(cards, 140, y, 1, "character"), { kind: "reorder", targetId: 2, after: false });
    assert.deepEqual(resolveDrop(cards, 180, y, 1, "character"), { kind: "reorder", targetId: 2, after: true });
});

test("arrastrando recto hacia arriba o abajo, por la mitad de la card, se ocupa su sitio", () => {
    assert.deepEqual(resolveDrop(cards, 160, 70, 9, "character"), { kind: "reorder", targetId: 2, after: false }); // sube
    assert.deepEqual(resolveDrop(cards, 50, 220, 1, "character"), { kind: "reorder", targetId: 4, after: true }); // baja
});

test("finales de fila: la fila la decide la posición real del puntero", () => {
    // A la derecha de la última card de la fila 1 (más allá de su borde): después de la 3, nunca la fila 2.
    assert.deepEqual(resolveDrop(cards, 340, 70, 9, "character"), { kind: "reorder", targetId: 3, after: true });
    // Misma x, a la altura de la fila 2: después de la última card de esa fila (el hueco: no cambia nada).
    assert.deepEqual(resolveDrop(cards, 340, 220, 9, "character"), { kind: "none" });
    // Principio de la fila 2: antes de la 4, no "después de la 3".
    assert.deepEqual(resolveDrop(cards, 5, 220, 9, "character"), { kind: "reorder", targetId: 4, after: false });
    // Entre filas (separación vertical): no se decide nada.
    assert.deepEqual(resolveDrop(cards, 50, 145, 9, "character"), { kind: "none" });
});
