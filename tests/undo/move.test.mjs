import { describe, expect, it } from "vitest";
import { fillGroup, kakeraMatches, moveBlock, moveCharacters, moveIntoNewGroup, restoreMoved } from "../../src/domain/operations.ts";

const loose = (id, kakera = 100) => ({ id, type: "character", name: `c${id}`, kakera, position: id });
const inside = (id, kakera = 100) => ({ id, name: `c${id}`, kakera, position: 1 });
const group = (id, characters) => ({ id, type: "group", name: `g${id}`, characters, position: id });
const ids = items => items.map(i => i.type === "group" ? [i.id, i.characters.map(c => c.id)] : i.id);

describe("mover y deshacer", () => {
    const base = () => [loose(1, 900), loose(2), group(10, [inside(3, 700)]), loose(4, 600), group(11, [inside(5)])];

    it("lleva la selección junta, sin cambiar su orden", () => {
        expect(ids(moveBlock(base(), [4, 2], null, 1))).toEqual([2, 4, 1, [10, [3]], [11, [5]]]);
        expect(ids(moveBlock(base(), [1, 2], null, 99))).toEqual([[10, [3]], 4, [11, [5]], 1, 2]);
    });

    it("deshace un cambio de puesto", () => {
        const before = base();
        const after = moveBlock(before, [4, 2], null, 1);
        expect(ids(restoreMoved(after, before, [4, 2], null))).toEqual(ids(before));
    });

    it("llena por kakera y deshace desde varios orígenes", () => {
        const before = base();
        const range = { min: 600, fromCategories: true };
        expect([...kakeraMatches(before, 11, range).values()].flat().sort()).toEqual([1, 3, 4]);
        const after = fillGroup(before, 11, range);
        expect(ids(after)).toEqual([2, [10, []], [11, [5, 1, 4, 3]]]);
        expect(ids(restoreMoved(after, before, [1, 3, 4], 11))).toEqual(ids(before));
    });

    it("quita la categoría creada para el movimiento si se queda vacía", () => {
        const before = [loose(1), loose(2)];
        const withNew = [...before, group(20, [])];
        const after = moveCharacters(withNew, [1], null, 20);
        expect(ids(restoreMoved(after, withNew, [1], 20, 20))).toEqual([1, 2]);
    });

    it("la categoría nueva queda en el mejor puesto de los que entran", () => {
        const withNew = [...base(), group(20, [])];
        const after = moveIntoNewGroup(withNew, [4, 2], null, 20);
        expect(ids(after)).toEqual([1, [20, [2, 4]], [10, [3]], [11, [5]]]);
        expect(ids(restoreMoved(after, withNew, [4, 2], 20, 20))).toEqual(ids(base()));
        expect(ids(moveIntoNewGroup(withNew, [3], 10, 20))).toEqual([1, 2, [10, []], [20, [3]], 4, [11, [5]]]);
    });

    it("si la categoría de origen ya no existe, vuelven sueltos", () => {
        const before = base();
        const after = moveCharacters(before, [3], 10, null).filter(i => i.id !== 10);
        expect(ids(restoreMoved(after, before, [3], null))).toContain(3);
    });
});
