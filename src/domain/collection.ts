import DashboardItem from "./dashboardItem.js";
import { ImportRecord } from "./history.js";

/** Una colección por servidor de Discord: sus personajes, su orden y sus categorías son independientes. */
export default interface Collection {
    id?: number;
    name: string;
    /** Color de fondo del icono, `#rrggbb`. */
    color: string;
    /** Imagen del icono ya reducida, como `data:image/…`. Sin ella se ven las iniciales. */
    image?: string;
    position?: number;
    /** Lo que se sabe del orden en Discord, para poder mandar solo los cambios. No va en la copia de seguridad. */
    discordOrder?: DiscordOrder;
}

/** La web no ve Discord: solo sabe el orden que se importó o que el usuario dice haber enviado. */
export interface DiscordOrder {
    /** Nombres en el último orden confirmado. Sin él, solo vale el comando completo. */
    known?: string[];
    /** Orden cuyos comandos se copiaron sin decir después si se enviaron. */
    copied?: string[];
}

export interface CollectionWithItems {
    collection: Collection;
    items: DashboardItem[];
    /** Solo se lee para la copia de seguridad y para borrar o recuperar la colección. */
    history?: ImportRecord[];
}

/** Colores que se ofrecen para el icono: todos se leen bien con las iniciales en blanco. */
export const COLLECTION_COLORS = ["#4752c4", "#1f7a45", "#b3261e", "#a6501b", "#8a6100", "#0b7285", "#a32c7c", "#7048b6", "#5c6370"];

/** Iniciales de las dos primeras palabras: "My collection" -> "MC". */
export function initials(name: string): string {
    const words = name.trim().split(/\s+/).filter(Boolean).slice(0, 2);
    // Por grafemas, para no partir un emoji compuesto.
    const segmenter = new Intl.Segmenter();
    return words.map(word => [...segmenter.segment(word)][0].segment).join("").toUpperCase();
}
