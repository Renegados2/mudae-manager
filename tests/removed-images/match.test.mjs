// Riesgo que cubre: una imagen que su dueño pidió retirar se sigue enseñando, porque el enlace guardado lleva el original codificado.
import assert from "node:assert/strict";
import { test } from "vitest";
import { parseCharacterList } from "../../src/domain/parser.ts";
import { directUrl, isRemoved } from "../../src/lib/characterImage.ts";

const [{ imgUrl }] = parseCharacterList("Rem 812 ka - https://mudae.net/uploads/123/aBc.png").characters;

test("reconoce una imagen retirada o todo su dominio en un enlace importado", () => {
    assert.equal(isRemoved(imgUrl, ["mudae.net/uploads/123/aBc.png"]), true);
    assert.equal(isRemoved(imgUrl, ["mudae.net"]), true);
});

test("no toca las demás", () => {
    assert.equal(isRemoved(imgUrl, []), false);
    assert.equal(isRemoved(imgUrl, ["mudae.net/uploads/124/aBc.png"]), false);
});

test("pide a Mudae sus imágenes y deja las de otros sitios en el proxy", () => {
    assert.equal(directUrl(imgUrl), "https://mudae.net/uploads/123/aBc.png");
    const [{ imgUrl: imgur }] = parseCharacterList("Rem 812 ka - https://imgur.com/aBc.png").characters;
    assert.equal(directUrl(imgur), imgur);
    assert.equal(directUrl("https://images.weserv.nl/?url=mudae.net.evil.com%2Fa.png&n=-1"), "https://images.weserv.nl/?url=mudae.net.evil.com%2Fa.png&n=-1");
});
