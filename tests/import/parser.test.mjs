// verifica la tarea import
// Riesgo que cubre: el importador guarda un nombre cortado o un kakera equivocado sin avisar. Nombres inventados o públicos, nunca una lista real.
import { test } from "vitest";
import assert from "node:assert/strict";
import { parseCharacterList } from "../../src/domain/parser.ts";

const URL = "https://mudae.net/uploads/1/a.png";
const read = (line) => {
    const { characters, unrecognized } = parseCharacterList(line);
    return characters[0] ? [characters[0].name, characters[0].kakera] : unrecognized;
};

test("lee el nombre entero y el kakera, con miles y espacios especiales", () => {
    const cases = {
        [`Rem 103 ka - ${URL}`]: ["Rem", 103],
        [`Rem 1.884 ka - ${URL}`]: ["Rem", 1884],
        [`Rem 1,234 ka - ${URL}`]: ["Rem", 1234],
        [`Rem 1.234.567 ka - ${URL}\r`]: ["Rem", 1234567],
        [`Goro (DitF) - ${URL}`]: ["Goro (DitF)", 0],
        [`Goro (DitF)\u00a095 ka - ${URL}`]: ["Goro (DitF)", 95],
        [`Goro (DitF)\u202f95\u202fka - ${URL}`]: ["Goro (DitF)", 95],
        [`Saber - Alter 50 ka - ${URL}`]: ["Saber - Alter", 50],
        [`Android 18 500 ka - ${URL}`]: ["Android 18", 500],
        [`2B - ${URL}`]: ["2B", 0],
        [`Rem 812 ka - <${URL}>`]: ["Rem", 812],
    };
    for (const [line, expected] of Object.entries(cases)) assert.deepEqual(read(line), expected, line);
});

test("un repetido entra una vez, «Imgur» se ignora y lo que no se entiende se devuelve", () => {
    const { characters, unrecognized } = parseCharacterList(
        [`Rem 10 ka - ${URL}`, "Imgur", "", `Rem 10 ka - ${URL}`, "Rem 10 ka", `Ram 1.5 ka - ${URL}`].join("\n"));
    assert.deepEqual(characters.map(c => c.name), ["Rem"]);
    assert.deepEqual(unrecognized, ["Rem 10 ka", `Ram 1.5 ka - ${URL}`]);
});
