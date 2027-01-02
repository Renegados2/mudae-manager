import { openCategoryPicker, PickerOption } from "../components/categoryPicker/categoryPicker.js";
import { openRenameDialog } from "../components/renameDialog/renameDialog.js";
import { queueToast, showToast, takeQueuedToast } from "../components/toast/toast.js";
import { deleteCollection, getAll, listCollections, restoreCollection, saveDiscordOrder, update } from "../data/collectionStore.js";
import Character from "../domain/character.js";
import { DiscordOrder } from "../domain/collection.js";
import DashboardItem from "../domain/dashboardItem.js";
import Group from "../domain/group.js";
import {
    createGroup, deleteFromGroup, deleteItem, deleteItems, moveCharacters, moveInGroup, moveItem, renameGroup, restoreOrder,
    restoreRemoved, sortItems, SortOptions,
} from "../domain/operations.js";
import { applyImport, diffImport } from "../domain/importDiff.js";
import { collectionStats } from "../domain/stats.js";
import { flattenNames, orderAfterImport } from "../domain/sortCommand.js";
import { t } from "../i18n/index.js";
import { announce } from "../lib/announce.js";
import { notifyDataChanged } from "./channels.js";
import { changeItems, openCollection, openItems } from "./collections.js";

/*
 * Todo lo que el usuario puede cambiar en su colección. Botones, teclado, menú y arrastre llaman a estas funciones, que
 * confirman si hace falta, guardan, avisan y piden el repintado. `groupId` es la categoría de la card, o null si está suelta.
 */

/** Más largo que un aviso normal: hay que leerlo y decidir. */
const UNDO_DURATION_MS = 10_000;

/** Avisa de un cambio ya guardado con un botón para deshacerlo. `restored` y `failed` son los avisos de después de pulsarlo. */
function offerUndo(message: string, undo: () => Promise<unknown>, restored: string, failed: string, label = t.undo.action): void {
    const run = async () => {
        try {
            await undo();
            showToast(restored);
        } catch (err) {
            console.error("No se pudo deshacer:", err);
            showToast(failed);
        }
        notifyDataChanged();
    };
    showToast(message, { duration: UNDO_DURATION_MS, action: { label, run } });
}

// ---- borrar

/** Aplica un borrado, ofrece deshacerlo y repinta. `name` es lo que se borra, para los avisos. */
async function remove(
    name: string, message: string, restored: string, change: (items: DashboardItem[]) => DashboardItem[]
): Promise<void> {
    try {
        // Deshacer se aplica a esta colección aunque mientras tanto se haya abierto otra.
        const collectionId = (await openCollection()).current.id;
        let before: DashboardItem[] = [];
        const after = await update(collectionId, items => {
            before = items;
            return change(items);
        });
        const removed = collectionStats(before).characters !== collectionStats(after).characters || before.length !== after.length;
        // Con una segunda pulsación sobre la misma card ya no hay nada que borrar, y el Deshacer de la primera sigue valiendo.
        if (removed) {
            const undo = () => update(collectionId, current => restoreRemoved(current, before, after));
            offerUndo(message, undo, restored, t.undo.failed(name));
        }
    } catch (err) {
        console.error("No se pudo borrar:", err);
        showToast(t.card.deleteFailed(name));
    }
    notifyDataChanged();
}

/** Borra un personaje o una categoría con todo lo que contiene. Solo pregunta si la categoría tiene personajes. */
export async function deleteCard(item: Character | Group, groupId: number | null): Promise<void> {
    const count = "characters" in item ? item.characters.length : 0;
    if (count > 0 && !confirm(t.category.confirmDelete(item.name, count))) return;
    const message = count > 0 ? t.category.deleted(item.name, count) : t.card.deleted(item.name);
    await remove(item.name, message, t.undo.restored(item.name),
        items => groupId === null ? deleteItem(items, item.id!) : deleteFromGroup(items, groupId, item.id!));
}

/** Borra los personajes seleccionados (todos de la misma vista). Pregunta si son varios. */
export async function deleteCharacters(ids: readonly number[], groupId: number | null): Promise<void> {
    if (ids.length === 0) return;
    if (ids.length > 1 && !confirm(t.select.confirmDelete(ids.length))) return;
    const name = t.characters(ids.length);
    await remove(name, t.card.deleted(name), t.undo.restored(name, ids.length), items => deleteItems(items, ids, groupId));
}

/** Borra una colección (pregunta si tiene personajes). Devuelve false si se cancela. `open` la abre al recuperarla. */
export async function deleteCollectionWithUndo(id: number, name: string, open: (id: number) => void): Promise<boolean> {
    const { characters } = collectionStats(await getAll(id));
    if (characters > 0 && !confirm(t.collections.confirmDelete(name, characters))) return false;
    const deleted = await deleteCollection(id);
    notifyDataChanged();
    offerUndo(t.card.deleted(name), async () => {
        await restoreCollection(deleted);
        open(id);
    }, t.undo.restored(name), t.undo.failed(name));
    return true;
}

// ---- importar

/** Lo que se borró al importar. Pasa por sessionStorage, porque el aviso sale en la página siguiente. */
interface ImportRemoval {
    collectionId: number;
    before: DashboardItem[];
    /** Ids de los personajes borrados. */
    removed: number[];
}

/**
 * Guarda una importación y borra los ausentes de `remove`. El resumen, con Deshacer si se ha borrado a alguien, queda para
 * la página siguiente (`showQueuedNotice`). Devuelve ese resumen, vacío si no ha cambiado nada.
 */
export async function importCharacters(collectionId: number, characters: readonly Character[], remove: readonly Character[]): Promise<string> {
    let before: DashboardItem[] = [];
    const after = await update(collectionId, items => {
        before = items;
        return applyImport(items, characters, remove);
    });
    const { added, updated, missing } = diffImport(before, characters);
    await learnOrder(collectionId, after, characters);
    const stillMissing = new Set(diffImport(after, characters).missing.map(m => m.character.id));
    const removed = missing.map(m => m.character.id!).filter(id => !stillMissing.has(id));

    const summary = t.import.summary(added.length, updated.length, removed.length);
    const message = summary ? t.import.complete(summary) : `${t.import.unchanged}.`;
    const undo: ImportRemoval | undefined = removed.length > 0 ? { collectionId, before, removed } : undefined;
    if (!queueToast(message, undo)) queueToast(message); // no cabe: al menos, el resumen
    return summary;
}

/** Apunta el orden de Discord que enseña la lista importada. Si falla, la importación ya está guardada y vale igual. */
async function learnOrder(collectionId: number, items: DashboardItem[], listed: readonly Character[]): Promise<void> {
    try {
        const previous = (await listCollections()).find(c => c.id === collectionId)?.discordOrder;
        const order = orderAfterImport(previous, flattenNames(items), listed);
        if (order && order !== previous) await saveDiscordOrder(collectionId, order);
    } catch (err) {
        console.error("No se pudo apuntar el orden de Discord:", err);
    }
}

/** Enseña el aviso que dejó la página anterior. Deshacer recupera a los borrados, pero mantiene lo añadido y actualizado. */
export function showQueuedNotice(): void {
    const queued = takeQueuedToast();
    if (!queued) return;
    const removal = queued.data as ImportRemoval | undefined;
    if (!removal) {
        showToast(queued.message);
        return;
    }
    const { collectionId, before, removed } = removal;
    const after = removed.reduce<DashboardItem[]>((items, id) => {
        const group = items.find(i => i.type === "group" && i.characters.some(c => c.id === id));
        return group ? deleteFromGroup(items, group.id!, id) : deleteItem(items, id);
    }, before);
    const name = t.characters(removed.length);
    offerUndo(
        queued.message,
        () => update(collectionId, current => restoreRemoved(current, before, after)),
        t.undo.restored(name, removed.length), t.undo.failed(name), t.undo.removal,
    );
}

// ---- mover

const nameOf = (items: readonly (Character | Group)[], id: number | null, fallback: string) =>
    items.find(i => i.id === id)?.name ?? fallback;

const cardsIn = (items: readonly DashboardItem[], groupId: number | null): readonly (Character | Group)[] => {
    if (groupId === null) return items;
    const group = items.find(i => i.id === groupId);
    return group?.type === "group" ? group.characters : [];
};

/**
 * Guarda el nuevo puesto de una card que el arrastre ya ha movido en pantalla: ni anuncia ni repinta.
 * Si falla, avisa y lanza el error, para que el arrastre la devuelva a su sitio.
 */
export async function saveOrder(id: number, groupId: number | null, position: number): Promise<DashboardItem[]> {
    let name = t.card.fallbackName;
    try {
        return await changeItems(items => {
            name = nameOf(cardsIn(items, groupId), id, name);
            return groupId === null ? moveItem(items, id, position) : moveInGroup(items, groupId, id, position);
        });
    } catch (err) {
        showToast(t.move.failed(name));
        throw err;
    }
}

/** Menú de la card: Move to top / position… / bottom. */
export async function moveToPosition(id: number, groupId: number | null, position: number): Promise<void> {
    try {
        const cards = cardsIn(await saveOrder(id, groupId, position), groupId);
        announce(t.move.movedToPosition(nameOf(cards, id, t.card.fallbackName), position, cards.length));
    } catch (err) {
        console.error("No se pudo mover la card:", err);
    }
    notifyDataChanged();
}

/** Mueve personajes entre la colección (`null`) y las categorías. `notify`: avisar en pantalla (al arrastrar ya se ve dónde cae). */
export async function moveToCategory(ids: readonly number[], fromGroupId: number | null, toGroupId: number | null, notify = false): Promise<void> {
    let name = ids.length === 1 ? t.card.fallbackName : t.characters(ids.length);
    try {
        const items = await changeItems(current => {
            if (ids.length === 1) name = nameOf(cardsIn(current, fromGroupId), ids[0], name);
            return moveCharacters(current, ids, fromGroupId, toGroupId);
        });
        const message = t.move.moved(name, toGroupId === null ? t.move.collection : nameOf(items, toGroupId, t.category.fallbackName));
        if (notify) showToast(message); else announce(message);
    } catch (err) {
        console.error("No se pudo mover el personaje:", err);
        showToast(t.move.failed(name));
    }
    notifyDataChanged();
}

/** Pregunta a qué categoría (o a la colección, si ya están en una) llevar los personajes, y los mueve. `name`: cómo llamarlos. */
export async function chooseCategory(ids: readonly number[], name: string, fromGroupId: number | null): Promise<void> {
    const groups = (await openItems()).filter((i): i is Group => i.type === "group" && i.id !== fromGroupId);
    const options: PickerOption[] = groups.map(g => ({ id: g.id!, label: g.name }));
    if (fromGroupId !== null) options.unshift({ id: null, label: t.move.toCollection });
    if (options.length === 0) {
        showToast(t.move.noCategories);
        return;
    }
    if (document.querySelector("dialog[open]")) return; // segunda pulsación mientras se leían las categorías
    const choice = await openCategoryPicker(t.move.toCategory(name), options);
    if (choice) await moveToCategory(ids, fromGroupId, choice.id, true);
}

// ---- ordenar

/** Ordena una vez la vista abierta. Sustituye el orden manual, así que se puede deshacer. */
export async function sortView(groupId: number | null, options: SortOptions): Promise<void> {
    try {
        const collectionId = (await openCollection()).current.id;
        let before: DashboardItem[] = [];
        const after = await update(collectionId, items => {
            before = items;
            return sortItems(items, groupId, options);
        });
        const criterion = t.autoSort.criterion(t.autoSort.by[options.by], t.autoSort.directions[options.by][options.descending ? "descending" : "ascending"]);
        if (after.every((item, i) => item === before[i])) { // lo que no cambia es el mismo objeto
            showToast(t.autoSort.unchanged(criterion));
        } else {
            const undo = () => update(collectionId, current => restoreOrder(current, before, groupId, options));
            offerUndo(t.autoSort.done(criterion), undo, t.autoSort.restored, t.autoSort.restoreFailed);
        }
    } catch (err) {
        console.error("No se pudo ordenar:", err);
        showToast(t.autoSort.failed);
    }
    notifyDataChanged();
}

// ---- crear

/** Crea una categoría vacía al final (o devuelve la que ya tiene ese nombre). Falla si un personaje suelto se llama igual. */
export async function createCategory(name: string): Promise<Group> {
    const items = await changeItems(current => createGroup(current, name));
    notifyDataChanged();
    return items.find((i): i is Group => i.type === "group" && i.name === name)!;
}

/** Pregunta el nombre nuevo de una categoría y se lo pone. */
export function renameCategory(id: number, current: string): void {
    if (document.querySelector("dialog[open]")) return;
    openRenameDialog(current, async (name) => {
        await changeItems(items => renameGroup(items, id, name));
        announce(t.category.renamed(name));
        notifyDataChanged();
    });
}

// ---- orden en Discord

/** Apunta que el usuario ya ha enviado `names` en ese orden. Se puede deshacer, por si se ha pulsado sin enviarlo. */
export async function markOrderSent(collectionId: number, names: string[], previous: DiscordOrder): Promise<void> {
    try {
        await saveDiscordOrder(collectionId, { known: names });
        offerUndo(t.sort.marked, () => saveDiscordOrder(collectionId, previous), t.sort.unmarked, t.sort.markFailed);
    } catch (err) {
        console.error("No se pudo apuntar el orden enviado:", err);
        showToast(t.sort.markFailed);
    }
}

export { saveDiscordOrder } from "../data/collectionStore.js";

/** Crea o guarda una colección. Devuelve su id; abrirla o repintar es cosa de quien llama. */
export { saveCollection } from "../data/collectionStore.js";
