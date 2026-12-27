// entorno compartido de los tests (vitest lo carga antes de cada archivo)
// Riesgo que cubre: ninguno por sí mismo; da a la app un DOM (jsdom), IndexedDB (fake-indexeddb) y fotogramas controlables.
import "fake-indexeddb/auto";
import { JSDOM } from "jsdom";

const dom = new JSDOM("<!DOCTYPE html><html><head></head><body></body></html>", { url: "http://localhost/" });
const w = dom.window;

// connection.ts lee window.indexedDB al cargarse; el DAO usa IDBKeyRange global.
w.indexedDB = globalThis.indexedDB;
w.IDBKeyRange = globalThis.IDBKeyRange;

// requestAnimationFrame manual: los tests deciden cuándo corre un fotograma y pueden contar los pendientes.
const frames = new Map();
let nextFrame = 1;
w.requestAnimationFrame = (cb) => { const id = nextFrame++; frames.set(id, cb); return id; };
w.cancelAnimationFrame = (id) => { frames.delete(id); };
globalThis.__frames = frames;

// Sin animaciones por defecto (FLIP y el asentado del fantasma se saltan): los tests miran orden y guardados.
globalThis.__reducedMotion = true;
w.matchMedia = (query) => ({
    media: query,
    matches: query.includes("reduce") && globalThis.__reducedMotion,
    addEventListener() {}, removeEventListener() {},
});

// Scroll de la ventana simulado (jsdom no hace scroll): scrollY cambia de verdad con scrollBy.
let scrollY = 0;
globalThis.__maxScrollY = 0;
Object.defineProperty(w, "scrollY", { configurable: true, get: () => scrollY });
Object.defineProperty(w, "scrollX", { configurable: true, get: () => 0 });
w.scrollBy = (_x, y) => { scrollY = Math.max(0, Math.min(globalThis.__maxScrollY, scrollY + y)); };
globalThis.__setScrollY = (y) => { scrollY = y; };

const names = [
    "window", "document", "location", "navigator",
    "Node", "Element", "HTMLElement", "HTMLInputElement", "HTMLButtonElement", "HTMLAnchorElement",
    "MutationObserver", "Event", "CustomEvent", "MouseEvent", "KeyboardEvent", "FocusEvent", "DOMRect",
    "getComputedStyle", "requestAnimationFrame", "cancelAnimationFrame",
];
for (const name of names) {
    let value = name === "window" ? w : w[name];
    if (typeof value === "function" && /^[a-z]/.test(name)) value = value.bind(w);
    Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
}
