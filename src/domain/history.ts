import Character from "./character.js";
import DashboardItem from "./dashboardItem.js";
import { collectionStats } from "./stats.js";

/** Nombre, kakera anterior y kakera nuevo. Como lista y no como objeto: puede haber miles. */
export type KakeraChange = [name: string, before: number, after: number];

/** Lo que cambió una importación. Solo se guardan los kakeras que cambian, no la lista entera. */
export interface ImportRecord {
    id?: number;
    collectionId?: number;
    /** Milisegundos desde 1970. */
    date: number;
    /** Totales de la colección después de importar. */
    characters: number;
    kakera: number;
    added: number;
    removed: number;
    changes: KakeraChange[];
}

const allCharacters = (items: readonly DashboardItem[]): Character[] => items.flatMap(i => i.type === "group" ? i.characters : [i]);

/** El registro de una importación, comparando la colección de antes y la de después; null si no cambió ningún valor ni personaje. */
export function importRecord(before: readonly DashboardItem[], after: readonly DashboardItem[], date: number): ImportRecord | null {
    const old = new Map(allCharacters(before).map(c => [c.id, c]));
    const changes: KakeraChange[] = [];
    let added = 0;
    let kept = 0;
    for (const { id, name, kakera } of allCharacters(after)) {
        const previous = id === undefined ? undefined : old.get(id); // los recién añadidos aún no tienen id
        if (!previous) {
            added++;
            continue;
        }
        kept++;
        // Un 0 es "no se sabe": pasar de 0 a un valor no es una subida.
        if (previous.kakera > 0 && previous.kakera !== kakera) changes.push([name, previous.kakera, kakera]);
    }
    const removed = old.size - kept;
    const totals = collectionStats(after);
    if (added + removed + changes.length === 0 && totals.kakera === collectionStats(before).kakera) return null;
    return { date, ...totals, added, removed, changes };
}

/** Cambio acumulado de cada personaje en todos los registros (en orden de fecha). Los que acaban como empezaron no salen. */
export function overallChanges(records: readonly ImportRecord[]): KakeraChange[] {
    const total = new Map<string, KakeraChange>();
    for (const [name, before, after] of records.flatMap(r => r.changes)) {
        total.set(name, [name, total.get(name)?.[1] ?? before, after]);
    }
    return [...total.values()].filter(([, before, after]) => before !== after);
}

/** Los que más cambian, primero. */
export function byDifference(changes: readonly KakeraChange[]): KakeraChange[] {
    const size = ([, before, after]: KakeraChange) => Math.abs(after - before);
    return [...changes].sort((a, b) => size(b) - size(a));
}
