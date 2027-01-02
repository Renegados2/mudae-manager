import Character from "./character.js";
import { DiscordOrder } from "./collection.js";
import DashboardItem from "./dashboardItem.js";

/** Mudae: `$sm <personaje 1> $ <personaje 2> $ ...` pone esos personajes al principio de la colección. */
export const SORT_PREFIX = "$sm ";
/** Mudae: `$smpos <referencia> $ <personaje 1> $ ...` pone esos personajes justo detrás de la referencia. */
export const POSITION_PREFIX = "$smpos ";
export const SORT_SEPARATOR = "$";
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

/** Posiciones de la subsecuencia creciente más larga de `values`; los -1 no cuentan. */
function longestIncreasing(values: readonly number[]): Set<number> {
    const tails: number[] = []; // tails[n]: dónde acaba la mejor subsecuencia de n + 1 elementos
    const previous: number[] = [];
    values.forEach((value, i) => {
        if (value === -1) return;
        let low = 0, high = tails.length;
        while (low < high) {
            const middle = (low + high) >> 1;
            if (values[tails[middle]] < value) low = middle + 1;
            else high = middle;
        }
        previous[i] = low > 0 ? tails[low - 1] : -1;
        tails[low] = i;
    });
    const result = new Set<number>();
    for (let i = tails.at(-1) ?? -1; i !== -1; i = previous[i]) result.add(i);
    return result;
}

/**
 * Comandos, en el orden de envío, que llevan la colección de Discord del orden `known` al de `names` moviendo solo lo que
 * cambia. Vacío si no cambia nada; null si no se puede calcular o si el comando completo sale igual de corto.
 *
 * - Se queda quieto el mayor grupo de personajes que ya está en el orden relativo bueno. Los demás, y los que no salen en
 *   `known`, van detrás del que tendrán delante; los del principio, con `$sm`.
 * - Se envían de arriba abajo: la referencia de cada comando ya está en su sitio cuando le toca.
 * - Un comando se alarga hasta el siguiente cambio si cabe, aunque nombre a alguno que no se mueve: así hay menos mensajes.
 */
export function buildChangeCommands(
    known: readonly string[], names: readonly string[], maxLength: number = MAX_COMMAND_LENGTH
): string[] | null {
    const target = names.filter(name => SORT_PREFIX.length + name.length <= maxLength); // los demás tampoco van en el completo
    if (new Set(target).size !== target.length) return null; // un nombre repetido no tiene una sola posición
    const rank = new Map(known.map((name, i) => [name, i]));
    const still = longestIncreasing(target.map(name => rank.get(name) ?? -1));

    const commands: string[] = [];
    let i = 0;
    while (i < target.length) {
        if (still.has(i)) {
            i++;
            continue;
        }
        let text = i === 0 ? SORT_PREFIX + target[0] : POSITION_PREFIX + target[i - 1] + SORT_SEPARATOR + target[i];
        if (text.length > maxLength) return null;
        let command = text;
        let end = i + 1;
        for (let next = end; next < target.length; next++) {
            text += SORT_SEPARATOR + target[next];
            if (text.length > maxLength) break;
            if (still.has(next)) continue; // solo se incluye si detrás cabe otro cambio
            command = text;
            end = next + 1;
        }
        commands.push(command);
        i = end;
    }

    const full = buildSortCommands(target, maxLength).commands;
    const length = (list: string[]) => list.reduce((sum, command) => sum + command.length, 0);
    const shorter = commands.length < full.length || (commands.length === full.length && length(commands) < length(full));
    return shorter || commands.length === 0 ? commands : null;
}

/**
 * Qué se sabe del orden de Discord después de importar `listed`; `names` es la colección ya importada.
 * Una lista completa dice el orden real. Si solo es una parte, sigue valiendo lo de antes. Y si viene ordenada por kakera o
 * por nombre puede ser el orden de la lista y no el de Discord (`$mmk=`): entonces no se sabe.
 */
export function orderAfterImport(
    previous: DiscordOrder | undefined, names: readonly string[], listed: readonly Character[]
): DiscordOrder | undefined {
    const order = listed.map(c => c.name);
    const inList = new Set(order);
    if (!names.every(name => inList.has(name))) return previous;
    const pairs = listed.slice(1).map((c, i) => [listed[i], c]);
    const byKakera = pairs.every(([a, b]) => a.kakera >= b.kakera) && pairs.some(([a, b]) => a.kakera > b.kakera);
    const byName = pairs.length > 0 && pairs.every(([a, b]) => a.name.localeCompare(b.name, "en", { sensitivity: "base" }) <= 0);
    const confirmed = previous?.known?.length === order.length && previous.known.every((name, i) => name === order[i]);
    return (byKakera || byName) && !confirmed ? {} : { known: order };
}
