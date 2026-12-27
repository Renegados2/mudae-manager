// verifica la tarea move-position
// Riesgo que cubre: el menú "mover" acepta posiciones inválidas o mueve otro item / a otra posición cuando la búsqueda está filtrando.
import { test } from "vitest";
import assert from "node:assert/strict";
import { enableCardMenu, parsePosition } from "../../src/components/cardMenu/cardMenu.ts";
import { cardsOf, makeGrid } from "../_shared/dom.mjs";

test("«Move to position…» rechaza valores fuera de 1..N y no numéricos", () => {
    for (const value of ["0", "6", "-1", "abc", "", "  ", "2.5", "1e1", "3x"]) {
        assert.equal(parsePosition(value, 5), null, `"${value}"`);
    }
    assert.equal(parsePosition("1", 5), 1);
    assert.equal(parsePosition(" 5 ", 5), 5);
});

test("con la búsqueda filtrando, mueve el item correcto a la posición real de la colección", async () => {
    const container = makeGrid([1, 2, 3, 4, 5].map(id => ({ id })));
    const cards = cardsOf(container);
    for (const c of cards.slice(0, 3)) c.classList.add("is-search-hidden"); // solo se ven 4 y 5
    const moves = [];
    enableCardMenu(container, (card, position, total) => { moves.push([card.dataset.itemId, position, total]); });

    const five = cards[4];
    const openMenu = () => five.dispatchEvent(new KeyboardEvent("keydown", { key: ".", bubbles: true, cancelable: true }));
    const item = (label) => [...document.querySelectorAll(".card-menu-item")].find(b => b.textContent === label);

    openMenu();
    assert.equal(item("Move to bottom").disabled, true, "la 5 ya es la última de las 5 (no de las 2 visibles)");
    item("Move to top").click();

    openMenu();
    item("Move to position…").click();
    const input = document.querySelector(".card-menu-input");
    input.value = "2";
    input.form.requestSubmit();

    assert.deepEqual(moves, [["5", 1, 5], ["5", 2, 5]]);
});
