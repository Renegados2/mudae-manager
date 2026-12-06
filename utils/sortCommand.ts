import DashboardItem from "../models/dashboardItem";

/** Mudae: `$sm <personaje 1> $ <personaje 2> $ ...` pone esos personajes al principio de la colección. */
export const SORT_PREFIX = "$sm ";
export const SORT_SEPARATOR = " $ ";
export const MAX_COMMAND_LENGTH = 2000; // límite de caracteres de un mensaje de Discord

export interface SortCommands {
    /** Comandos en el orden en que hay que enviarlos a Discord. */
    commands: string[];
    /** Nombres que por sí solos no caben en un comando (no se incluyen en ninguno). */
    skipped: string[];
}

/** Nombres en el orden del dashboard; los personajes de un grupo se expanden en el sitio del grupo. */
export function flattenNames(items: DashboardItem[]): string[] {
    const names: string[] = [];
    for (const item of items) {
        if (item.type === "group") {
            for (const character of item.characters ?? []) names.push(character.name);
        } else {
            names.push(item.name);
        }
    }
    return names;
}

/**
 * Reparte los nombres (ya ordenados, el 1.º primero) en comandos `$sm` de como mucho `maxLength` caracteres.
 *
 * - Un nombre nunca se parte: si no cabe en el comando actual, pasa entero al siguiente.
 * - Cada `$sm` coloca sus personajes al principio de la colección, así que se envían de atrás hacia delante:
 *   primero el bloque con las posiciones más altas y al final el que contiene el nº 1.
 *   Ej. [1..10] en 2 comandos -> `$sm 6 $ 7 $ 8 $ 9 $ 10` y después `$sm 1 $ 2 $ 3 $ 4 $ 5`.
 */
export function buildSortCommands(names: string[], maxLength: number = MAX_COMMAND_LENGTH): SortCommands {
    const chunks: string[][] = [];
    const skipped: string[] = [];
    let current: string[] = [];
    let length = SORT_PREFIX.length;

    for (const name of names) {
        if (SORT_PREFIX.length + name.length > maxLength) {
            skipped.push(name);
            continue;
        }

        const needed = (current.length > 0 ? SORT_SEPARATOR.length : 0) + name.length;
        if (current.length > 0 && length + needed > maxLength) {
            chunks.push(current);
            current = [];
            length = SORT_PREFIX.length;
        }

        length += (current.length > 0 ? SORT_SEPARATOR.length : 0) + name.length;
        current.push(name);
    }
    if (current.length > 0) chunks.push(current);

    return {
        commands: chunks.reverse().map(chunk => SORT_PREFIX + chunk.join(SORT_SEPARATOR)),
        skipped,
    };
}
