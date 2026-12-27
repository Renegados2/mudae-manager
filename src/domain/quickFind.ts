import { CollectionWithItems } from "./collection.js";
import { normalizeText } from "./search.js";

/** Una categoría o un personaje al que se puede saltar, con todo lo necesario para llegar hasta él. */
export interface Place {
    type: "character" | "group";
    id: number;
    name: string;
    imgUrl?: string;
    collectionId: number;
    collectionName: string;
    /** Categoría en la que está el personaje, o null si está suelto (o si es una categoría). */
    group: { id: number; name: string } | null;
    /** Nombre ya normalizado: se compara en cada tecla. */
    key: string;
}

/** Todas las categorías y personajes. Los de la colección abierta van delante, y ese orden es el que desempata. */
export function listPlaces(content: readonly CollectionWithItems[], openId: number): Place[] {
    const places: Place[] = [];
    const sorted = [...content].sort((a, b) => Number(b.collection.id === openId) - Number(a.collection.id === openId));
    for (const { collection, items } of sorted) {
        const add = (type: Place["type"], { id, name, imgUrl }: { id?: number; name: string; imgUrl?: string }, group: Place["group"]) =>
            places.push({ type, id: id!, name, imgUrl, collectionId: collection.id!, collectionName: collection.name, group, key: normalizeText(name) });
        for (const item of items) {
            add(item.type === "group" ? "group" : "character", item, null);
            if (item.type !== "group") continue;
            for (const character of item.characters) add("character", character, { id: item.id!, name: item.name });
        }
    }
    return places;
}

/** 0: el nombre entero · 1: empieza así · 2: alguna palabra empieza así · 3: lo contiene. */
function rank(key: string, needle: string): number {
    if (key === needle) return 0;
    if (key.startsWith(needle)) return 1;
    return key.includes(` ${needle}`) ? 2 : 3;
}

/**
 * Los sitios cuyo nombre contiene lo buscado (como la búsqueda de la cuadrícula), los más parecidos primero.
 * Sin texto, o con `#` delante como en Discord, solo categorías.
 */
export function findPlaces(places: readonly Place[], query: string): Place[] {
    const text = normalizeText(query);
    const needle = text.replace(/^#\s*/, "");
    const onlyGroups = needle !== text || text === "";
    return places
        .filter(p => (!onlyGroups || p.type === "group") && p.key.includes(needle))
        .sort((a, b) => needle === "" ? 0 : rank(a.key, needle) - rank(b.key, needle));
}
