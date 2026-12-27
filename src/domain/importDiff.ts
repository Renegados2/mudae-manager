import Character from "./character.js";
import DashboardItem from "./dashboardItem.js";
import { addCharacters, deleteFromGroup, deleteItem } from "./operations.js";

export interface UpdatedCharacter {
    before: Character;
    after: Character;
}

export interface MissingCharacter {
    character: Character;
    /** Nombre de su categoría, o null si está suelto. */
    category: string | null;
}

/** Qué cambiaría en una colección al importar una lista. */
export interface ImportDiff {
    added: Character[];
    updated: UpdatedCharacter[];
    /** Están en la colección y no en la lista. Puede ser solo que se haya pegado una parte. */
    missing: MissingCharacter[];
}

/** El personaje guardado con el kakera y la imagen de la lista; si no cambia nada, el mismo objeto. */
function merge<T extends Character>(saved: T, listed: Character | undefined): T {
    if (!listed) return saved;
    // Un 0 significa que la lista venía sin kakera: no borra el que ya se conoce.
    const kakera = listed.kakera || saved.kakera;
    return kakera === saved.kakera && listed.imgUrl === saved.imgUrl ? saved : { ...saved, kakera, imgUrl: listed.imgUrl };
}

const byName = (characters: readonly Character[]) => new Map(characters.map(c => [c.name, c]));

/** Compara por nombre, contando también los personajes que están dentro de una categoría. */
export function diffImport(items: readonly DashboardItem[], characters: readonly Character[]): ImportDiff {
    const listed = byName(characters);
    const saved = new Set<string>();
    const updated: UpdatedCharacter[] = [];
    const missing: MissingCharacter[] = [];
    const compare = (character: Character, category: string | null) => {
        saved.add(character.name);
        if (!listed.has(character.name)) {
            missing.push({ character, category });
            return;
        }
        const after = merge(character, listed.get(character.name));
        if (after !== character) updated.push({ before: character, after });
    };
    for (const item of items) {
        if (item.type === "group") item.characters.forEach(c => compare(c, item.name));
        else compare(item, null);
    }
    return { added: characters.filter(c => !saved.has(c.name)), updated, missing };
}

/**
 * Añade los nuevos al final, actualiza los que ya estaban sin moverlos y borra solo los de `remove`. Vuelve a comparar con
 * `items`: si la colección ha cambiado desde la revisión, no se borra a nadie que no sea el que se eligió (mismo id y nombre).
 */
export function applyImport(
    items: readonly DashboardItem[], characters: readonly Character[], remove: readonly Character[] = []
): DashboardItem[] {
    const chosen = new Map(remove.map(c => [c.id, c.name]));
    let result = [...items];
    for (const { character } of diffImport(items, characters).missing) {
        const id = character.id;
        if (id === undefined || chosen.get(id) !== character.name) continue;
        const group = result.find(i => i.type === "group" && i.characters.some(c => c.id === id));
        result = group ? deleteFromGroup(result, group.id!, id) : deleteItem(result, id);
    }

    const listed = byName(characters);
    const merged = result.map(item => {
        if (item.type === "character") return merge(item, listed.get(item.name));
        const inside = item.characters.map(c => merge(c, listed.get(c.name)));
        return inside.some((c, i) => c !== item.characters[i]) ? { ...item, characters: inside } : item;
    });
    return addCharacters(merged, characters);
}
