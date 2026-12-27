import Character from "./character.js";
import DashboardItem from "./dashboardItem.js";
import Group from "./group.js";

/*
 * Cambios sobre la lista ordenada de una colección. Son funciones puras: devuelven una lista nueva y no tocan la recibida.
 * Los items que no cambian se devuelven tal cual (el mismo objeto): así el almacén sabe cuáles no tiene que escribir.
 * Las posiciones de primer nivel las numera el almacén según el orden de la lista.
 */

type TopCharacter = Extract<DashboardItem, { type: "character" }>;

const characterNames = (items: readonly DashboardItem[]) => items.flatMap(i => i.type === "group" ? i.characters.map(c => c.name) : [i.name]);
const allIds = (items: readonly DashboardItem[]) => items.flatMap(i => i.type === "group" ? [i.id, ...i.characters.map(c => c.id)] : [i.id]);

/** Lleva el elemento `from` a la posición `newPos` (1..N; fuera de rango se ajusta a los límites). */
function reorder<T>(list: readonly T[], from: number, newPos: number): T[] {
    if (!Number.isFinite(newPos)) throw new Error(`Posición no válida: ${newPos}`);
    const target = Math.min(Math.max(Math.round(newPos), 1), list.length);
    const result = [...list];
    const [moved] = result.splice(from, 1);
    result.splice(target - 1, 0, moved);
    return result;
}

function indexOfItem(items: readonly DashboardItem[], id: number): number {
    const index = items.findIndex(i => i.id === id);
    if (index === -1) throw new Error(`No existe el elemento ${id}`);
    return index;
}

function groupById(items: readonly DashboardItem[], id: number): Group {
    const group = items.find(i => i.id === id);
    if (group?.type !== "group") throw new Error(`No existe la categoría ${id}`);
    return group;
}

/** Cambia los personajes de una categoría y los numera desde 1. */
function withCharacters(items: readonly DashboardItem[], group: Group, characters: Character[]): DashboardItem[] {
    const numbered = characters.map((c, i) => c.position === i + 1 ? c : { ...c, position: i + 1 });
    const unchanged = numbered.length === group.characters.length && numbered.every((c, i) => c === group.characters[i]);
    return unchanged ? [...items] : items.map(i => i === group ? { ...group, characters: numbered } : i);
}

export function moveItem(items: readonly DashboardItem[], id: number, newPos: number): DashboardItem[] {
    return reorder(items, indexOfItem(items, id), newPos);
}

export function moveInGroup(items: readonly DashboardItem[], groupId: number, characterId: number, newPos: number): DashboardItem[] {
    const group = groupById(items, groupId);
    const from = group.characters.findIndex(c => c.id === characterId);
    if (from === -1) throw new Error(`El personaje ${characterId} no está en la categoría ${groupId}`);
    return withCharacters(items, group, reorder(group.characters, from, newPos));
}

/**
 * Mueve un personaje entre el primer nivel (`null`) y las categorías. Al entrar en una categoría va al final;
 * al salir queda justo detrás de ella.
 */
export function moveCharacter(
    items: readonly DashboardItem[], characterId: number, fromGroupId: number | null, toGroupId: number | null
): DashboardItem[] {
    if (fromGroupId === toGroupId) return [...items];

    let character: Character;
    let rest: DashboardItem[];
    if (fromGroupId === null) {
        const found = items[indexOfItem(items, characterId)];
        if (found.type !== "character") throw new Error(`${characterId} no es un personaje`);
        const { type: _type, collectionId: _collectionId, ...plain } = found;
        character = plain;
        rest = items.filter(i => i !== found);
    } else {
        const from = groupById(items, fromGroupId);
        const found = from.characters.find(c => c.id === characterId);
        if (!found) throw new Error(`El personaje ${characterId} no está en la categoría ${fromGroupId}`);
        character = found;
        rest = withCharacters(items, from, from.characters.filter(c => c !== found));
    }

    if (toGroupId !== null) {
        const to = groupById(rest, toGroupId);
        return withCharacters(rest, to, [...to.characters, character]);
    }
    const top: TopCharacter = { ...character, type: "character" };
    rest.splice(indexOfItem(rest, fromGroupId!) + 1, 0, top);
    return rest;
}

/** Borra un personaje de primer nivel o una categoría con todos sus personajes. */
export function deleteItem(items: readonly DashboardItem[], id: number): DashboardItem[] {
    return items.filter(i => i.id !== id);
}

export function deleteFromGroup(items: readonly DashboardItem[], groupId: number, characterId: number): DashboardItem[] {
    const group = groupById(items, groupId);
    return withCharacters(items, group, group.characters.filter(c => c.id !== characterId));
}

/** Añade una categoría vacía al final. Si ya existe una con ese nombre, no cambia nada. */
export function createGroup(items: readonly DashboardItem[], name: string): DashboardItem[] {
    const existing = items.find(i => i.name === name);
    if (existing?.type === "character") throw new Error(`Ya existe un personaje llamado '${name}'`);
    return existing ? [...items] : [...items, { type: "group", name, characters: [] }];
}

/** Añade al final los personajes que aún no están, ni sueltos ni dentro de una categoría. */
export function addCharacters(items: readonly DashboardItem[], characters: readonly Character[]): DashboardItem[] {
    const names = new Set(characterNames(items));
    const result = [...items];
    for (const character of characters) {
        if (names.has(character.name)) continue;
        names.add(character.name);
        result.push({ ...character, type: "character" });
    }
    return result;
}

/** Vuelve a meter en `list` los elementos de `previous` que cumplen `lost`, cada uno detrás del que tenía delante. */
function putBack<T extends { id?: number }>(list: readonly T[], previous: readonly T[], lost: (item: T) => boolean): T[] {
    const result = [...list];
    previous.forEach((item, i) => {
        if (!lost(item)) return;
        let at = 0;
        for (let p = i - 1; p >= 0 && at === 0; p--) at = result.findIndex(r => r.id === previous[p].id) + 1;
        result.splice(at, 0, item);
    });
    return result;
}

/**
 * Deshace un borrado (`before` -> `after`) sobre la colección tal como está ahora: recupera solo lo que se borró y respeta
 * lo que haya cambiado después. No repite un personaje que se haya vuelto a añadir, y si su categoría ya no existe, vuelve suelto.
 */
export function restoreRemoved(
    current: readonly DashboardItem[], before: readonly DashboardItem[], after: readonly DashboardItem[]
): DashboardItem[] {
    const existing = new Set([...allIds(after), ...allIds(current)]);
    const namesAfter = new Set(characterNames(after));
    const addedSince = new Set(characterNames(current).filter(name => !namesAfter.has(name)));
    const lost = (c: Character) => !existing.has(c.id) && !addedSince.has(c.name);

    const lostGroup = (g: Group) => !existing.has(g.id);
    const previous = before.map(i => i.type === "group" && lostGroup(i) ? { ...i, characters: i.characters.filter(lost) } : i);
    let result = putBack(current, previous, i => i.type === "group" ? lostGroup(i) : lost(i));

    for (const group of before) {
        if (group.type !== "group" || lostGroup(group) || !group.characters.some(lost)) continue;
        const target = result.find((i): i is Group => i.type === "group" && i.id === group.id);
        result = target
            ? withCharacters(result, target, putBack(target.characters, group.characters, lost))
            : [...result, ...group.characters.filter(lost).map((c): TopCharacter => ({ ...c, type: "character" }))];
    }
    return result;
}
