import { describe, expect, it } from "vitest";
import { resolveDrop } from "../../src/grid/dropZone.js";

// Lista de una columna: filas de 300x60 separadas 6 px. La 3 es una categoría.
const card = (id, type, top) => ({ id, type, rect: { left: 0, top, width: 300, height: 60 } });
const cards = [card(1, "character", 0), card(2, "character", 66), card(3, "group", 132)];
const at = (y, dragged = 1) => resolveDrop(cards, 20, y, dragged, "character", true);

describe("destino en la lista compacta", () => {
    it("decide antes o después por la altura, no por la x", () => {
        expect(at(70)).toEqual({ kind: "reorder", targetId: 2, after: false });
        expect(at(122)).toEqual({ kind: "reorder", targetId: 2, after: true });
    });

    it("el centro de una categoría la llena y sus bordes reordenan", () => {
        expect(at(162)).toEqual({ kind: "into", targetId: 3 });
        expect(at(135)).toEqual({ kind: "reorder", targetId: 3, after: false });
        expect(at(189)).toEqual({ kind: "reorder", targetId: 3, after: true });
    });
});
