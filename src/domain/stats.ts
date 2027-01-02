import Character from "./character.js";
import { t } from "../i18n/index.js";
import DashboardItem from "./dashboardItem.js";

/** Totales de una colección: número de personajes y kakera sumado. */
export interface CollectionStats {
    characters: number;
    kakera: number;
}

/** Suma una lista de personajes (un kakera que no sea un número válido cuenta como 0). */
export function characterStats(characters: readonly Character[]): CollectionStats {
    let kakera = 0;
    for (const c of characters) {
        if (Number.isFinite(c.kakera)) kakera += c.kakera;
    }
    return { characters: characters.length, kakera };
}

/** Totales de todo el dashboard, contando también los personajes que están dentro de categorías. */
export function collectionStats(items: readonly DashboardItem[]): CollectionStats {
    const total: CollectionStats = { characters: 0, kakera: 0 };
    for (const item of items) {
        const s = item.type === "group" ? characterStats(item.characters ?? []) : characterStats([item]);
        total.characters += s.characters;
        total.kakera += s.kakera;
    }
    return total;
}

export interface CategoryStats extends CollectionStats {
    /** null: los personajes sueltos, fuera de las categorías. */
    name: string | null;
    average: number;
}

export interface Statistics extends CollectionStats {
    average: number;
    /** Los de más kakera, de mayor a menor. */
    top: Character[];
    /** Las categorías (y los sueltos, si los hay) de más a menos valor. */
    categories: CategoryStats[];
}

const TOP_COUNT = 10;

const average = ({ characters, kakera }: CollectionStats): number => characters ? Math.round(kakera / characters) : 0;

/** Foto de la colección tal como está ahora. */
export function statistics(items: readonly DashboardItem[]): Statistics {
    const all: Character[] = [];
    const loose: Character[] = [];
    const categories: CategoryStats[] = [];
    const add = (name: string | null, characters: readonly Character[]) => {
        const stats = characterStats(characters);
        categories.push({ name, ...stats, average: average(stats) });
    };
    for (const item of items) {
        if (item.type !== "group") loose.push(item);
        else {
            add(item.name, item.characters ?? []);
            all.push(...item.characters ?? []);
        }
    }
    all.push(...loose);
    // Sin categorías, una fila "sin categoría" solo repetiría los totales.
    if (categories.length && loose.length) add(null, loose);
    categories.sort((a, b) => b.kakera - a.kakera);

    const total = characterStats(all);
    const value = (c: Character) => Number.isFinite(c.kakera) ? c.kakera : 0;
    return { ...total, average: average(total), top: [...all].sort((a, b) => value(b) - value(a)).slice(0, TOP_COUNT), categories };
}

/** "148 characters · 52,300 kakera" */
export function formatStats(stats: CollectionStats): string {
    return t.stats(stats.characters, stats.kakera);
}
