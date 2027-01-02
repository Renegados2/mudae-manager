/** Rutas (`#collection-<id>` y `#collection-<id>/channel-<id>`) y aviso de "los datos han cambiado", compartidos por la página y la barra lateral. */

export const DATA_CHANGED_EVENT = "mudae:data-changed";
/** La búsqueda ha cambiado qué cards se ven (se lanza sobre el contenedor de cards). */
export const FILTERED_EVENT = "mudae:filtered";
/** Quita la búsqueda y el rango de kakera; se lanza en la cuadrícula. */
export const CLEAR_FILTERS_EVENT = "mudae:clear-filters";

export function collectionHash(collectionId: number): string {
    return `#collection-${collectionId}`;
}

export function channelHash(collectionId: number, groupId: number): string {
    return `${collectionHash(collectionId)}/channel-${groupId}`;
}

/** Id de la colección que dice la URL, o null si no lo dice (vale la última abierta). */
export function routeCollectionId(): number | null {
    const match = /^#collection-(\d+)(?:\/|$)/.exec(location.hash);
    return match ? Number(match[1]) : null;
}

/** Id de la categoría abierta según el hash de la URL, o null si estamos en la colección. También vale el antiguo `#channel-<id>`. */
export function currentChannelId(): number | null {
    const match = /^#(?:collection-\d+\/)?channel-(\d+)$/.exec(location.hash);
    return match ? Number(match[1]) : null;
}

export function notifyDataChanged(): void {
    document.dispatchEvent(new Event(DATA_CHANGED_EVENT));
}

export function onDataChanged(handler: () => void): void {
    document.addEventListener(DATA_CHANGED_EVENT, handler);
}
