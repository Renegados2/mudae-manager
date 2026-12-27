// verifica la tarea repaint
// Riesgo que cubre: al reutilizar cards, la pantalla queda en otro orden que los datos (y el siguiente arrastre guarda una posición falsa).
import { beforeEach, test } from "vitest";
import assert from "node:assert/strict";
import { renderCards } from "../../src/grid/renderer.ts";
import { order, resetDom } from "../_shared/dom.mjs";

const character = (id, name = `N${id}`) => ({ type: "character", id, name, kakera: id, imgUrl: "x" });
const paint = (container, items) => renderCards(items, container, () => {});

beforeEach(resetDom);

test("tras cualquier cambio el orden en pantalla es el de los datos", () => {
    const container = document.createElement("div");
    const orders = [[1, 2, 3, 4, 5], [2, 3, 4, 5, 1], [1, 2, 3, 4, 5], [5, 4, 3, 2, 1], [3, 9, 1], [], [4, 3, 7, 9, 1, 2]];
    for (const ids of orders) {
        paint(container, ids.map(id => character(id)));
        assert.deepEqual(order(container), ids);
    }
});

test("solo se crean de nuevo las cards cuyo contenido cambia", () => {
    const container = document.createElement("div");
    const group = { type: "group", id: 3, name: "favs", characters: [character(8)] };
    paint(container, [character(1), character(2), group]);
    const [one, two, favs] = container.children;

    paint(container, [{ ...group, characters: [character(8), character(9)] }, character(2, "Renamed"), character(1)]);
    assert.equal(container.children[2], one);
    assert.notEqual(container.children[1], two);
    assert.notEqual(container.children[0], favs);
    assert.ok(container.children[0].dataset.search.includes("N9"));
});
