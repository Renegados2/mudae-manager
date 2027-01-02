import Character from "./character.js";
import DashboardItem from "./dashboardItem.js";
import Group from "./group.js";
import { characterStats } from "./stats.js";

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
 * Mueve personajes entre el primer nivel (`null`) y las categorías, conservando el orden que tenían entre ellos.
 * Al entrar en una categoría van al final; al salir quedan justo detrás de ella.
 */
export function moveCharacters(
    items: readonly DashboardItem[], ids: readonly number[], fromGroupId: number | null, toGroupId: number | null
): DashboardItem[] {
    if (fromGroupId === toGroupId) return [...items];

    const wanted = new Set(ids);
    const source: readonly (Character | DashboardItem)[] = fromGroupId === null ? items : groupById(items, fromGroupId).characters;
    const moved = source.filter((c): c is Character | TopCharacter => wanted.has(c.id!) && !("characters" in c));
    if (moved.length !== wanted.size) throw new Error(`Hay personajes que no están en ${fromGroupId ?? "la colección"}: ${ids}`);
    const rest = deleteItems(items, ids, fromGroupId);

    if (toGroupId !== null) {
        const plain = moved.map((c): Character => {
            if (!("type" in c)) return c;
            const { type: _type, collectionId: _collectionId, ...character } = c;
            return character;
        });
        const to = groupById(rest, toGroupId);
        return withCharacters(rest, to, [...to.characters, ...plain]);
    }
    rest.splice(indexOfItem(rest, fromGroupId!) + 1, 0, ...moved.map((c): TopCharacter => ({ ...c, type: "character" })));
    return rest;
}

export function moveCharacter(
    items: readonly DashboardItem[], characterId: number, fromGroupId: number | null, toGroupId: number | null
): DashboardItem[] {
    return moveCharacters(items, [characterId], fromGroupId, toGroupId);
}

/** Todos los personajes, sueltos o dentro de una categoría, con la categoría en la que están. */
function placedCharacters(items: readonly DashboardItem[]) {
    return items.flatMap((i): { id: number; name: string; groupId: number | null }[] => i.type === "group"
        ? i.characters.map(c => ({ id: c.id!, name: c.name, groupId: i.id! }))
        : [{ id: i.id!, name: i.name, groupId: null }]);
}

/** Ids de los personajes con esos nombres que aún no están en la categoría, y los nombres que no están en la colección. */
export function matchForCategory(
    items: readonly DashboardItem[], names: readonly string[], groupId: number | null
): { ids: number[]; missing: string[] } {
    const wanted = new Set(names);
    const found = placedCharacters(items).filter(c => wanted.has(c.name));
    const known = new Set(found.map(c => c.name));
    return {
        ids: found.filter(c => groupId === null || c.groupId !== groupId).map(c => c.id),
        missing: [...wanted].filter(name => !known.has(name)),
    };
}

/** Mete en la categoría los personajes `ids`, estén donde estén, al final y en el orden de la colección. */
export function gatherInCategory(items: readonly DashboardItem[], ids: readonly number[], groupId: number): DashboardItem[] {
    const wanted = new Set(ids);
    const found = placedCharacters(items).filter(c => wanted.has(c.id) && c.groupId !== groupId);
    let result = [...items];
    // De uno en uno y en orden: cada uno entra al final, así que quedan como estaban entre ellos.
    for (const c of found) result = moveCharacter(result, c.id, c.groupId, groupId);
    return result;
}

/** Lleva varios elementos de una vista, juntos y en el orden que tenían, a partir de la posición `newPos`. */
export function moveBlock(items: readonly DashboardItem[], ids: readonly number[], groupId: number | null, newPos: number): DashboardItem[] {
    if (!Number.isFinite(newPos)) throw new Error(`Posición no válida: ${newPos}`);
    const wanted = new Set(ids);
    const block = <T extends { id?: number }>(list: readonly T[]): T[] => {
        const rest = list.filter(i => !wanted.has(i.id!));
        const at = Math.min(Math.max(Math.round(newPos), 1), rest.length + 1) - 1;
        rest.splice(at, 0, ...list.filter(i => wanted.has(i.id!)));
        return rest;
    };
    if (groupId === null) return block(items);
    const group = groupById(items, groupId);
    return withCharacters(items, group, block(group.characters));
}

export interface KakeraRange {
    min: number;
    max?: number;
    /** Coger también los que ya están en otras categorías. */
    fromCategories: boolean;
}

/** Personajes que entrarían en la categoría `groupId` por su kakera, agrupados por dónde están ahora. */
export function kakeraMatches(items: readonly DashboardItem[], groupId: number, { min, max = Infinity, fromCategories }: KakeraRange): Map<number | null, number[]> {
    const matches = new Map<number | null, number[]>();
    const add = (c: Character, from: number | null) => {
        if (c.kakera < min || c.kakera > max) return;
        if (!matches.has(from)) matches.set(from, []);
        matches.get(from)!.push(c.id!);
    };
    for (const item of items) {
        if (item.type === "character") add(item, null);
        else if (fromCategories && item.id !== groupId) item.characters.forEach(c => add(c, item.id!));
    }
    return matches;
}

/** Mete en la categoría los personajes que da `kakeraMatches`. */
export function fillGroup(items: readonly DashboardItem[], groupId: number, range: KakeraRange): DashboardItem[] {
    let result = [...items];
    for (const [from, ids] of kakeraMatches(items, groupId, range)) result = moveCharacters(result, ids, from, groupId);
    return result;
}

/**
 * Mueve personajes a una categoría recién creada y la coloca donde estaba el mejor puesto de ellos (el más cercano al 1).
 * Si salen de otra categoría, queda justo detrás de esa.
 */
export function moveIntoNewGroup(
    items: readonly DashboardItem[], ids: readonly number[], fromGroupId: number | null, groupId: number
): DashboardItem[] {
    const position = fromGroupId === null
        ? items.findIndex(i => ids.includes(i.id!)) + 1
        : indexOfItem(items, fromGroupId) + 2;
    return moveItem(moveCharacters(items, ids, fromGroupId, groupId), groupId, position);
}

/** Borra varios elementos del primer nivel (`null`) o de una categoría. Los que ya no están se ignoran. */
export function deleteItems(items: readonly DashboardItem[], ids: readonly number[], groupId: number | null): DashboardItem[] {
    const gone = new Set(ids);
    if (groupId === null) return items.filter(i => !gone.has(i.id!));
    const group = groupById(items, groupId);
    return withCharacters(items, group, group.characters.filter(c => !gone.has(c.id!)));
}

export interface SortOptions {
    by: "kakera" | "name";
    descending: boolean;
    /**
     * Qué pasa con las categorías del primer nivel: se quedan en su puesto, se ordenan mezcladas con los personajes, o se
     * ordenan aparte y van delante o detrás. Su kakera es la suma del de sus personajes.
     */
    categories: "keep" | "mixed" | "first" | "last";
    /** Ordenar también los personajes de dentro de cada categoría. */
    inside: boolean;
}

type Sortable = Character | DashboardItem;

const nameCollator = new Intl.Collator("en", { sensitivity: "base", numeric: true });
const isGroup = (item: Sortable): item is Group => "characters" in item;

/** Copia ordenada; los empates conservan el orden que tenían, también en descendente. */
function sorted<T extends Sortable>(list: readonly T[], { by, descending }: SortOptions): T[] {
    const sign = descending ? -1 : 1;
    if (by === "name") return [...list].sort((a, b) => sign * nameCollator.compare(a.name, b.name));
    const kakera = new Map<Sortable, number>(list.map(i => [i, characterStats(isGroup(i) ? i.characters : [i]).kakera]));
    return [...list].sort((a, b) => sign * (kakera.get(a)! - kakera.get(b)!));
}

/** Ordena los elementos que cumplen `movable` entre los puestos que ya ocupan; los demás no se mueven. */
function sortInPlace<T>(list: readonly T[], movable: (item: T) => boolean, sort: (items: T[]) => T[]): T[] {
    const result = sort(list.filter(movable));
    let next = 0;
    return list.map(item => movable(item) ? result[next++] : item);
}

/** Ordena una vez el primer nivel (`null`) o los personajes de una categoría. */
export function sortItems(items: readonly DashboardItem[], groupId: number | null, options: SortOptions): DashboardItem[] {
    if (groupId !== null) {
        const group = groupById(items, groupId);
        return withCharacters(items, group, sorted(group.characters, options));
    }
    let result = [...items];
    if (options.inside) {
        for (const item of items) if (isGroup(item)) result = withCharacters(result, item, sorted(item.characters, options));
    }
    if (options.categories === "mixed") return sorted(result, options);
    if (options.categories === "keep") return sortInPlace(result, i => !isGroup(i), list => sorted(list, options));
    const groups = sorted(result.filter(isGroup), options);
    const characters = sorted(result.filter(i => !isGroup(i)), options);
    return options.categories === "first" ? [...groups, ...characters] : [...characters, ...groups];
}

/**
 * Deshace `sortItems` sobre la colección tal como está ahora: lo que se ordenó y sigue en la vista recupera el orden que
 * tenía en `before`. Lo añadido después no se mueve, ni las categorías si no se habían ordenado.
 */
export function restoreOrder(
    current: readonly DashboardItem[], before: readonly DashboardItem[], groupId: number | null, options: SortOptions
): DashboardItem[] {
    const restore = <T extends Sortable>(list: readonly T[], previous: readonly Sortable[], movable: (item: T) => boolean): T[] => {
        const rank = new Map(previous.map((item, i) => [item.id, i]));
        return sortInPlace(list, i => rank.has(i.id) && movable(i), found => found.sort((a, b) => rank.get(a.id)! - rank.get(b.id)!));
    };
    const restoreInside = (list: readonly DashboardItem[], id: number) => {
        const group = groupById(list, id);
        return withCharacters(list, group, restore(group.characters, groupById(before, id).characters, () => true));
    };
    if (groupId !== null) return restoreInside(current, groupId);

    let result = [...current];
    if (options.inside) {
        const known = new Set(before.filter(isGroup).map(g => g.id));
        for (const item of current) if (isGroup(item) && known.has(item.id)) result = restoreInside(result, item.id!);
    }
    return restore(result, before, i => options.categories !== "keep" || !isGroup(i));
}

/**
 * Deshace un movimiento de `ids` (`before` es la colección de antes; `toGroupId`, adónde fueron) sobre la colección tal como
 * está ahora: los que siguen en el destino vuelven a su categoría y a su orden. Si la categoría de la que salieron ya no
 * existe, vuelven sueltos. `createdGroupId`: categoría creada para el movimiento, que se quita si se queda vacía.
 */
export function restoreMoved(
    current: readonly DashboardItem[], before: readonly DashboardItem[], ids: readonly number[], toGroupId: number | null,
    createdGroupId?: number
): DashboardItem[] {
    const wanted = new Set(ids);
    const origin = new Map<number, number | null>();
    for (const item of before) {
        if (wanted.has(item.id!)) origin.set(item.id!, null);
        if (item.type === "group") for (const c of item.characters) if (wanted.has(c.id!)) origin.set(c.id!, item.id!);
    }
    const exists = (list: readonly DashboardItem[], id: number | null) => id === null || list.some(i => i.id === id);
    const here: readonly { id?: number }[] = toGroupId === null ? current
        : exists(current, toGroupId) ? groupById(current, toGroupId).characters : [];
    const present = new Set(here.map(i => i.id));

    let result = [...current];
    const views = new Set(origin.values());
    for (const from of views) {
        const back = [...origin].filter(([id, group]) => group === from && present.has(id)).map(([id]) => id);
        if (back.length > 0) result = moveCharacters(result, back, toGroupId, exists(result, from) ? from : null);
    }
    const order: SortOptions = { by: "name", descending: false, categories: "mixed", inside: false };
    for (const view of views) {
        if (exists(result, view)) result = restoreOrder(result, before, view, order);
    }
    return result.filter(i => !(i.id === createdGroupId && i.type === "group" && i.characters.length === 0));
}

/** Borra un personaje de primer nivel o una categoría con todos sus personajes. */
export function deleteItem(items: readonly DashboardItem[], id: number): DashboardItem[] {
    return items.filter(i => i.id !== id);
}

export function deleteFromGroup(items: readonly DashboardItem[], groupId: number, characterId: number): DashboardItem[] {
    const group = groupById(items, groupId);
    return withCharacters(items, group, group.characters.filter(c => c.id !== characterId));
}

/** Pone o quita (con "") la nota de un personaje, esté suelto o en una categoría. */
export function setNote(items: readonly DashboardItem[], characterId: number, note: string): DashboardItem[] {
    const noted = <T extends Character>(character: T): T => {
        if ((character.note ?? "") === note) return character;
        const { note: _old, ...rest } = character;
        return (note ? { ...rest, note } : rest) as T;
    };
    for (const item of items) {
        if (item.type === "character") {
            if (item.id === characterId) return items.map(i => i === item ? noted(item) : i);
        } else if (item.characters.some(c => c.id === characterId)) {
            return withCharacters(items, item, item.characters.map(c => c.id === characterId ? noted(c) : c));
        }
    }
    throw new Error(`No existe el personaje ${characterId}`);
}

/** Añade una categoría vacía al final. Si ya existe una con ese nombre, no cambia nada. */
export function createGroup(items: readonly DashboardItem[], name: string): DashboardItem[] {
    const existing = items.find(i => i.name === name);
    if (existing?.type === "character") throw new Error(`Ya existe un personaje llamado '${name}'`);
    return existing ? [...items] : [...items, { type: "group", name, characters: [] }];
}

/** Cambia el nombre de una categoría. Falla si otra categoría o un personaje suelto ya se llama así. */
export function renameGroup(items: readonly DashboardItem[], groupId: number, name: string): DashboardItem[] {
    const group = groupById(items, groupId);
    if (group.name === name) return [...items];
    if (items.some(i => i.name === name)) throw new Error(`Ya existe un elemento llamado '${name}'`);
    return items.map(i => i === group ? { ...group, name } : i);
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

/**
 * Deshace una copia desde otra colección (`before` -> `after`) sobre la colección tal como está ahora: quita los personajes
 * añadidos, devuelve a su sitio los que se metieron en la categoría y quita esa categoría si la creó la copia y se queda vacía.
 */
export function restoreCopied(
    current: readonly DashboardItem[], before: readonly DashboardItem[], after: readonly DashboardItem[]
): DashboardItem[] {
    const known = new Set(allIds(before));
    const loose = new Set(before.filter(i => i.type === "character").map(i => i.id));
    const moved = new Set(after.flatMap(i => i.type === "group" ? i.characters.map(c => c.id!).filter(id => loose.has(id)) : []));
    const alive = new Set(allIds(current));
    const copied = (id: number) => !known.has(id) || moved.has(id);

    let result = current.filter(i => i.type === "group" || !copied(i.id!));
    for (const group of [...result]) {
        if (group.type !== "group") continue;
        const kept = group.characters.filter(c => !copied(c.id!));
        if (!known.has(group.id!) && kept.length === 0) result = result.filter(i => i !== group);
        else result = withCharacters(result, group, kept);
    }
    // Los movidos que se hayan borrado mientras tanto no vuelven.
    const back = new Set([...moved].filter(id => alive.has(id)));
    return restoreRemoved(result, before.filter(i => !moved.has(i.id!) || back.has(i.id!)), before.filter(i => !moved.has(i.id!)));
}
