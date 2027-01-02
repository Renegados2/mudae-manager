import { openNoteDialog } from "../components/noteDialog/noteDialog.js";
import { openCategoryPicker, openPicker, PickerOption } from "../components/categoryPicker/categoryPicker.js";
import { openRenameDialog } from "../components/renameDialog/renameDialog.js";
import { queueToast, showToast, takeQueuedToast } from "../components/toast/toast.js";
import { deleteCollection, getAll, listCollections, restoreCollection, saveDiscordOrder, update } from "../data/collectionStore.js";
import Character from "../domain/character.js";
import { DiscordOrder } from "../domain/collection.js";
import DashboardItem from "../domain/dashboardItem.js";
import Group from "../domain/group.js";
import {
    addCharacters, createGroup, deleteFromGroup, deleteItem, deleteItems, fillGroup, gatherInCategory, KakeraRange, kakeraMatches,
    matchForCategory, moveBlock, moveCharacters, moveInGroup, moveIntoNewGroup, moveItem, renameGroup, restoreCopied, restoreMoved,
    restoreOrder, restoreRemoved, setNote, sortItems, SortOptions,
} from "../domain/operations.js";
import { ImportRecord, importRecord } from "../domain/history.js";
import { applyImport, diffImport } from "../domain/importDiff.js";
import { collectionStats } from "../domain/stats.js";
import { flattenNames, orderAfterImport } from "../domain/sortCommand.js";
import { matchesQuery } from "../domain/search.js";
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
    /** Lo apuntado en el historial, para corregirlo al recuperarlos. */
    record: ImportRecord | null;
}

/**
 * Guarda una importación y borra los ausentes de `remove`. El resumen, con Deshacer si se ha borrado a alguien, queda para
 * la página siguiente (`showQueuedNotice`). Devuelve ese resumen, vacío si no ha cambiado nada.
 */
export async function importCharacters(collectionId: number, characters: readonly Character[], remove: readonly Character[]): Promise<string> {
    let before: DashboardItem[] = [];
    let record: ImportRecord | null = null;
    const after = await update(collectionId, items => {
        before = items;
        return applyImport(items, characters, remove);
    }, (old, current) => record = importRecord(old, current, Date.now()));
    const { added, updated, missing } = diffImport(before, characters);
    await learnOrder(collectionId, after, characters);
    const stillMissing = new Set(diffImport(after, characters).missing.map(m => m.character.id));
    const removed = missing.map(m => m.character.id!).filter(id => !stillMissing.has(id));

    const summary = t.import.summary(added.length, updated.length, removed.length);
    const message = summary ? t.import.complete(summary) : `${t.import.unchanged}.`;
    const undo: ImportRemoval | undefined = removed.length > 0 ? { collectionId, before, removed, record } : undefined;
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
    const { collectionId, before, removed, record } = removal;
    const after = removed.reduce<DashboardItem[]>((items, id) => {
        const group = items.find(i => i.type === "group" && i.characters.some(c => c.id === id));
        return group ? deleteFromGroup(items, group.id!, id) : deleteItem(items, id);
    }, before);
    const name = t.characters(removed.length);
    offerUndo(
        queued.message,
        () => update(collectionId, current => restoreRemoved(current, before, after),
            // Sin esto, el historial enseñaría una bajada del total que se ha deshecho.
            (_, current) => record && { ...record, ...collectionStats(current), removed: 0 }),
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
 * Guarda un cambio que recoloca `ids` (que acaban en `toGroupId`) y, si de verdad cambia algo, ofrece deshacerlo.
 * `message` es el aviso, con la colección de antes y la de después.
 */
async function applyMove(
    ids: () => readonly number[], toGroupId: number | null, change: (items: DashboardItem[]) => DashboardItem[],
    message: (before: DashboardItem[], after: DashboardItem[]) => string, createdGroupId?: number
): Promise<DashboardItem[]> {
    const collectionId = (await openCollection()).current.id;
    let before: DashboardItem[] = [];
    const after = await update(collectionId, items => {
        before = items;
        return change(items);
    });
    if (after.length !== before.length || after.some((item, i) => item !== before[i])) {
        const moved = ids();
        const undo = () => update(collectionId, current => restoreMoved(current, before, moved, toGroupId, createdGroupId));
        offerUndo(message(before, after), undo, t.undo.moved, t.undo.moveFailed);
    }
    return after;
}

/**
 * Guarda el nuevo puesto de una card que el arrastre ya ha movido en pantalla: no repinta.
 * Si falla, avisa y lanza el error, para que el arrastre la devuelva a su sitio.
 */
export async function saveOrder(id: number, groupId: number | null, position: number): Promise<DashboardItem[]> {
    let name = t.card.fallbackName;
    try {
        return await applyMove(() => [id], groupId, items => {
            name = nameOf(cardsIn(items, groupId), id, name);
            return groupId === null ? moveItem(items, id, position) : moveInGroup(items, groupId, id, position);
        }, (_before, after) => t.move.movedToPosition(name, position, cardsIn(after, groupId).length));
    } catch (err) {
        showToast(t.move.failed(name));
        throw err;
    }
}

/** Menú de la card: Move to top / position… / bottom. */
export async function moveToPosition(id: number, groupId: number | null, position: number): Promise<void> {
    try {
        await saveOrder(id, groupId, position);
    } catch (err) {
        console.error("No se pudo mover la card:", err);
    }
    notifyDataChanged();
}

/** Lleva los personajes seleccionados, juntos, a partir de la posición `position` de la vista. */
export async function moveSelection(ids: readonly number[], groupId: number | null, position: number): Promise<void> {
    const name = t.characters(ids.length);
    try {
        await applyMove(() => ids, groupId, items => moveBlock(items, ids, groupId, position), () => t.move.movedBlock(name, position));
    } catch (err) {
        console.error("No se pudo mover la selección:", err);
        showToast(t.move.failed(name));
    }
    notifyDataChanged();
}

/** Mete en la categoría los personajes con el kakera de `range`. */
export async function fillByKakera(groupId: number, range: KakeraRange): Promise<void> {
    let ids: number[] = [];
    let category = t.category.fallbackName;
    try {
        await applyMove(() => ids, groupId, items => {
            category = nameOf(items, groupId, category);
            ids = [...kakeraMatches(items, groupId, range).values()].flat();
            return fillGroup(items, groupId, range);
        }, () => t.move.moved(t.characters(ids.length), category));
    } catch (err) {
        console.error("No se pudo llenar la categoría:", err);
        showToast(t.move.failed(category));
    }
    notifyDataChanged();
}

/** Mueve personajes entre la colección (`null`) y las categorías. `createdGroupId`: el destino se acaba de crear para esto. */
export async function moveToCategory(
    ids: readonly number[], fromGroupId: number | null, toGroupId: number | null, createdGroupId?: number
): Promise<void> {
    let name = ids.length === 1 ? t.card.fallbackName : t.characters(ids.length);
    try {
        await applyMove(() => ids, toGroupId, current => {
            if (ids.length === 1) name = nameOf(cardsIn(current, fromGroupId), ids[0], name);
            return createdGroupId === undefined
                ? moveCharacters(current, ids, fromGroupId, toGroupId)
                : moveIntoNewGroup(current, ids, fromGroupId, createdGroupId);
        }, (_before, after) => t.move.moved(name, toGroupId === null ? t.move.collection : nameOf(after, toGroupId, t.category.fallbackName)),
        createdGroupId);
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
    if (document.querySelector("dialog[open]")) return; // segunda pulsación mientras se leían las categorías
    const choice = await openCategoryPicker(t.move.toCategory(name), options);
    if (!choice) return;
    if (choice.create === undefined) await moveToCategory(ids, fromGroupId, choice.id);
    else if (choice.create === "") {
        openRenameDialog("", name => moveToNewCategory(ids, fromGroupId, name), {
            title: t.category.newTitle, submit: t.category.create, failed: t.category.createFailed,
        });
    } else {
        await moveToNewCategory(ids, fromGroupId, choice.create).catch(err => {
            console.error("No se pudo crear la categoría:", err);
            showToast(t.category.createFailed);
        });
    }
}

/** Crea la categoría (o usa la que ya se llame así) y mete los personajes. */
async function moveToNewCategory(ids: readonly number[], fromGroupId: number | null, name: string): Promise<void> {
    const known = new Set((await openItems()).map(i => i.id));
    const group = await createCategory(name);
    await moveToCategory(ids, fromGroupId, group.id!, known.has(group.id) ? undefined : group.id);
}

/**
 * Lleva a una categoría los personajes de la colección que salen en una lista pegada. Se puede deshacer.
 * `createdGroupId`: la categoría, si se acaba de crear para esto.
 */
export async function sortListIntoCategory(
    collectionId: number, names: readonly string[], groupId: number, createdGroupId?: number
): Promise<void> {
    try {
        let before: DashboardItem[] = [];
        let ids: number[] = [];
        let missing = 0;
        const after = await update(collectionId, items => {
            before = items;
            const match = matchForCategory(items, names, groupId);
            ids = match.ids;
            missing = match.missing.length;
            return gatherInCategory(items, ids, groupId);
        });
        const target = nameOf(after, groupId, t.category.fallbackName);
        const notFound = missing > 0 ? ` ${t.filtered.notFound(missing)}` : "";
        if (ids.length === 0) {
            showToast(t.filtered.nothingToMove(target) + notFound, { duration: UNDO_DURATION_MS });
        } else {
            const undo = () => update(collectionId, current => restoreMoved(current, before, ids, groupId, createdGroupId));
            offerUndo(t.move.moved(t.characters(ids.length), target) + notFound, undo, t.undo.moved, t.undo.moveFailed);
        }
    } catch (err) {
        console.error("No se pudo clasificar la lista:", err);
        showToast(t.filtered.failed);
    }
    notifyDataChanged();
}

// ---- copiar a otra colección

/**
 * Añade `characters` a la colección `collectionId`, y dentro de la categoría `category` si se da (se crea si falta). Los que
 * ya están (por nombre) no se duplican ni cambian (tampoco su nota); si están sueltos, entran en la categoría. Se puede deshacer.
 */
async function copyCharacters(collectionId: number, target: string, characters: readonly Character[], category: string | null): Promise<void> {
    const plain = characters.map(({ name, kakera, imgUrl, note }): Character => ({ name, kakera, imgUrl, ...(note && { note }) }));
    const names = new Set(plain.map(c => c.name));
    let before: DashboardItem[] = [];
    let after = await update(collectionId, items => {
        before = items;
        return addCharacters(category === null ? items : createGroup(items, category), plain);
    });
    let sorted = 0;
    const known = new Set(before.map(i => i.id));
    if (category !== null) {
        // En dos pasos: un personaje solo recibe su id al guardarse suelto.
        after = await update(collectionId, items => {
            const group = items.find(i => i.type === "group" && i.name === category)!;
            const ids = items.filter(i => i.type === "character" && names.has(i.name)).map(i => i.id!);
            sorted = ids.filter(id => known.has(id)).length;
            return moveCharacters(items, ids, null, group.id!);
        });
    }
    const added = collectionStats(after).characters - collectionStats(before).characters;
    const created = category !== null && !before.some(i => i.type === "group" && i.name === category);
    if (added === 0 && sorted === 0 && !created) {
        showToast(t.copy.nothing(target));
        return;
    }
    const undo = () => update(collectionId, current => restoreCopied(current, before, after));
    const message = t.copy.done(target, category, added, sorted, plain.length - added - sorted);
    offerUndo(message, undo, t.copy.undone(target), t.copy.undoFailed);
}

/** Pregunta a qué colección copiar las cards `ids` de la vista abierta (personajes, o una categoría entera). */
export async function chooseCopy(ids: readonly number[], name: string, fromGroupId: number | null): Promise<void> {
    try {
        const { collections, current } = await openCollection();
        const options = collections.filter(c => c.id !== current.id);
        if (options.length === 0) {
            showToast(t.copy.noCollections);
            return;
        }
        const items = await getAll(current.id);
        if (document.querySelector("dialog[open]")) return;
        const choice = await openPicker({
            title: t.copy.title(name),
            placeholder: t.copy.filter,
            options,
            keyboardOnDemand: true,
            search: (all, query) => all.filter(c => matchesQuery(query, c.name)),
            paint: (row, collection) => { row.textContent = collection.name; },
            message: (_query, found) => found === 0 ? t.copy.empty : "",
        });
        if (!choice) return;
        const wanted = new Set(ids);
        const card = items.find(i => i.id === ids[0]);
        const group = fromGroupId === null ? (card?.type === "group" ? card : undefined) : items.find(i => i.id === fromGroupId);
        const category = group?.type === "group" ? group.name : null;
        const characters = fromGroupId === null && card?.type === "group"
            ? card.characters
            : cardsIn(items, fromGroupId).filter((c): c is Character => wanted.has(c.id!) && !("characters" in c));
        await copyCharacters(choice.id!, choice.name, characters, category);
    } catch (err) {
        console.error("No se pudo copiar:", err);
        showToast(t.copy.failed);
    }
    notifyDataChanged();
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

// ---- notas

/** Abre la nota privada de un personaje. Guardarla vacía la quita; el cambio se puede deshacer. */
export function editNote(id: number, name: string, current: string): void {
    if (document.querySelector("dialog[open]")) return;
    openNoteDialog(name, current, async (note) => {
        if (note === current) return;
        // Deshacer se aplica a esta colección aunque mientras tanto se haya abierto otra.
        const collectionId = (await openCollection()).current.id;
        await update(collectionId, items => setNote(items, id, note));
        const undo = () => update(collectionId, items => setNote(items, id, current));
        offerUndo(note ? t.note.saved(name) : t.note.removed(name), undo, t.note.undone, t.note.undoFailed);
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
