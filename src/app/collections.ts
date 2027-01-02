import { getAll, getHistory, listCollections, onOtherTabChange, update } from "../data/collectionStore.js";
import Collection from "../domain/collection.js";
import DashboardItem from "../domain/dashboardItem.js";
import { ImportRecord } from "../domain/history.js";
import { isExample } from "../lib/exampleMode.js";
import { notifyDataChanged, routeCollectionId } from "./channels.js";

const LAST_KEY = isExample ? "mudae:last-example-collection" : "mudae:last-collection";

/** Colección abierta en esta página. */
let openId: number | undefined;

/** sessionStorage: la de esta pestaña, también al pasar a importar. localStorage: la última abierta en cualquiera. */
function remembered(): number[] {
    try {
        return [sessionStorage.getItem(LAST_KEY), localStorage.getItem(LAST_KEY)].filter(v => v !== null).map(Number);
    } catch {
        return []; // almacenamiento bloqueado: se abre la primera
    }
}

function remember(id: number): void {
    try {
        sessionStorage.setItem(LAST_KEY, String(id));
        localStorage.setItem(LAST_KEY, String(id));
    } catch {
        // sin almacenamiento solo se pierde el recuerdo de cuál era la última
    }
}

export interface OpenCollection {
    collections: Collection[];
    current: Collection & { id: number };
}

/** Qué colección toca enseñar: la de la URL; si no la dice o ya no existe, la que estaba abierta; si no, la primera. */
export async function openCollection(): Promise<OpenCollection> {
    const collections = await listCollections();
    const route = routeCollectionId();
    const byId = (id: number | null | undefined) => collections.find(c => c.id === id);
    if (route !== null && !byId(route)) history.replaceState(null, "", location.pathname + location.search);

    let current = byId(route) ?? byId(openId);
    for (const id of remembered()) current ??= byId(id);
    current ??= collections[0];
    openId = current.id;
    remember(current.id!);
    return { collections, current: current as OpenCollection["current"] };
}

/** Lo que hay en la colección abierta, en orden. */
export async function openItems(): Promise<DashboardItem[]> {
    return getAll((await openCollection()).current.id);
}

/** Nombre e historial de importaciones de la colección abierta. */
export async function openHistory(): Promise<{ name: string; records: ImportRecord[] }> {
    const { current } = await openCollection();
    return { name: current.name, records: await getHistory(current.id) };
}

/** Todas las colecciones con su contenido, y cambiarlas por las de una copia de seguridad. */
export { readAll as readCollections, replaceAll as replaceCollections } from "../data/collectionStore.js";

/**
 * Repinta cuando los datos han cambiado sin que esta página se entere: en otra pestaña, o mientras el navegador la tenía
 * congelada y se vuelve a ella con Atrás. Una pestaña oculta espera a que se mire: leer la colección la apunta como la última abierta.
 */
export function followOutsideChanges(): void {
    let pending = false;
    onOtherTabChange(() => {
        if (document.hidden) pending = true;
        else notifyDataChanged();
    });
    document.addEventListener("visibilitychange", () => {
        if (document.hidden || !pending) return;
        pending = false;
        notifyDataChanged();
    });
    window.addEventListener("pageshow", (e) => { if (e.persisted) notifyDataChanged(); });
}

/** Aplica un cambio de domain/operations.ts a la colección abierta. Devuelve cómo queda. */
export async function changeItems(change: (items: DashboardItem[]) => DashboardItem[]): Promise<DashboardItem[]> {
    return update(openId ?? (await openCollection()).current.id, change);
}
