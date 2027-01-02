import { Place } from "../domain/quickFind.js";
import { channelHash, collectionHash, currentChannelId, notifyDataChanged, routeCollectionId } from "./channels.js";
import { openCollection } from "./collections.js";
import { home } from "../i18n/index.js";

const KEY = "mudae:jump";

/** Abre la categoría, o el sitio donde está el personaje, y deja apuntada la card que el dashboard debe enseñar. */
export async function jumpTo(place: Place): Promise<void> {
    const groupId = place.type === "group" ? place.id : place.group?.id;
    const hash = groupId === undefined ? collectionHash(place.collectionId) : channelHash(place.collectionId, groupId);
    try {
        if (place.type === "character") sessionStorage.setItem(KEY, String(place.id));
        else sessionStorage.removeItem(KEY);
    } catch {
        // sin almacenamiento se abre el sitio, pero sin señalar la card
    }

    if (!document.getElementById("character-card-container")) {
        location.assign(`${home}${hash}`);
        return;
    }
    if (routeCollectionId() === null) {
        // La entrada actual del historial pasa a decir su colección: si no, Atrás volvería a "la última abierta", que ya es otra.
        const { id } = (await openCollection()).current;
        const channelId = currentChannelId();
        history.replaceState(null, "", channelId === null ? collectionHash(id) : channelHash(id, channelId));
    }
    if (location.hash === hash) notifyDataChanged(); // ya está abierto: basta con repintar para que se señale la card
    else location.hash = hash;
}

/** Id de la card a la que se acaba de saltar, o null. Solo la devuelve una vez. */
export function takeJump(): number | null {
    try {
        const id = sessionStorage.getItem(KEY);
        sessionStorage.removeItem(KEY);
        return id === null ? null : Number(id);
    } catch {
        return null;
    }
}
