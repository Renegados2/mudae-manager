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

/** "148 characters · 52,300 kakera" */
export function formatStats(stats: CollectionStats): string {
    return t.stats(stats.characters, stats.kakera);
}
