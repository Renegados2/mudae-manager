/** Rutas de canal (`#channel-<id>`) y aviso de "los datos han cambiado" compartidos por la página y la barra lateral. */

export const DATA_CHANGED_EVENT = "mudae:data-changed";
/** La búsqueda ha cambiado qué cards se ven (se lanza sobre el contenedor de cards). */
export const FILTERED_EVENT = "mudae:filtered";

export function channelHash(groupId: number): string {
    return `#channel-${groupId}`;
}

/** Id de la categoría abierta según el hash de la URL, o null si estamos en el dashboard global. */
export function currentChannelId(): number | null {
    const match = /^#channel-(\d+)$/.exec(location.hash);
    return match ? Number(match[1]) : null;
}

export function notifyDataChanged(): void {
    document.dispatchEvent(new Event(DATA_CHANGED_EVENT));
}

export function onDataChanged(handler: () => void): void {
    document.addEventListener(DATA_CHANGED_EVENT, handler);
}
