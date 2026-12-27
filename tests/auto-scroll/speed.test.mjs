// verifica la tarea auto-scroll
// Riesgo que cubre: el auto-scroll va en la dirección equivocada, se dispara lejos de los bordes o se desboca sin límite.
import { test } from "vitest";
import assert from "node:assert/strict";
import { scrollSpeed } from "../../src/grid/autoScroll.ts";

test("velocidad: cero fuera de la zona, crece al acercarse, signo según el borde y limitada al máximo", () => {
    const speed = (y) => scrollSpeed(y, 0, 800, 80, 20);

    for (const y of [80, 400, 720]) assert.equal(speed(y), 0, `y=${y}`);

    // Borde superior: negativa y creciente (en valor absoluto) al acercarse.
    assert.ok(speed(60) < 0);
    assert.ok(Math.abs(speed(20)) > Math.abs(speed(60)));
    // Borde inferior: positiva y creciente.
    assert.ok(speed(740) > 0);
    assert.ok(speed(790) > speed(740));
    // Nunca pasa del máximo, ni en el borde ni más allá.
    for (const y of [0, -50, 800, 900]) assert.equal(Math.abs(speed(y)), 20, `y=${y}`);
});
