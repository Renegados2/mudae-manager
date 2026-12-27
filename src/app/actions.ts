import { openCategoryPicker, PickerOption } from "../components/categoryPicker/categoryPicker.js";
import { showToast } from "../components/toast/toast.js";
import { deleteCollection, getAll, restoreCollection, update } from "../data/collectionStore.js";
import Character from "../domain/character.js";
import DashboardItem from "../domain/dashboardItem.js";
import Group from "../domain/group.js";
import {
    createGroup, deleteFromGroup, deleteItem, moveCharacter, moveInGroup, moveItem, restoreRemoved,
} from "../domain/operations.js";
import { collectionStats } from "../domain/stats.js";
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

function offerUndo(name: string, message: string, undo: () => Promise<unknown>): void {
    const run = async () => {
        try {
            await undo();
            showToast(t.undo.restored(name));
        } catch (err) {
            console.error("No se pudo deshacer:", err);
            showToast(t.undo.failed(name));
        }
        notifyDataChanged();
    };
    showToast(message, { duration: UNDO_DURATION_MS, action: { label: t.undo.action, run } });
}

// ---- borrar

/** Borra un personaje o una categoría con todo lo que contiene. Solo pregunta si la categoría tiene personajes. */
export async function deleteCard(item: Character | Group, groupId: number | null): Promise<void> {
    const count = "characters" in item ? item.characters.length : 0;
    if (count > 0 && !confirm(t.category.confirmDelete(item.name, count))) return;
    try {
        // Deshacer se aplica a esta colección aunque mientras tanto se haya abierto otra.
        const collectionId = (await openCollection()).current.id;
        let before: DashboardItem[] = [];
        const after = await update(collectionId, items => {
            before = items;
            return groupId === null ? deleteItem(items, item.id!) : deleteFromGroup(items, groupId, item.id!);
        });
        const removed = collectionStats(before).characters !== collectionStats(after).characters || before.length !== after.length;
        // Con una segunda pulsación sobre la misma card ya no hay nada que borrar, y el Deshacer de la primera sigue valiendo.
        if (removed) {
            const message = count > 0 ? t.category.deleted(item.name, count) : t.card.deleted(item.name);
            offerUndo(item.name, message, () => update(collectionId, current => restoreRemoved(current, before, after)));
        }
    } catch (err) {
        console.error("No se pudo borrar:", err);
        showToast(t.card.deleteFailed(item.name));
    }
    notifyDataChanged();
}

/** Borra una colección (pregunta si tiene personajes). Devuelve false si se cancela. `open` la abre al recuperarla. */
export async function deleteCollectionWithUndo(id: number, name: string, open: (id: number) => void): Promise<boolean> {
    const { characters } = collectionStats(await getAll(id));
    if (characters > 0 && !confirm(t.collections.confirmDelete(name, characters))) return false;
    const deleted = await deleteCollection(id);
    notifyDataChanged();
    offerUndo(name, t.card.deleted(name), async () => {
        await restoreCollection(deleted);
        open(id);
    });
    return true;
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

/** Mueve un personaje entre la colección (`null`) y las categorías. */
export async function moveToCategory(id: number, fromGroupId: number | null, toGroupId: number | null): Promise<void> {
    let name = t.card.fallbackName;
    try {
        const items = await changeItems(current => {
            name = nameOf(cardsIn(current, fromGroupId), id, name);
            return moveCharacter(current, id, fromGroupId, toGroupId);
        });
        announce(t.move.moved(name, toGroupId === null ? t.move.collection : nameOf(items, toGroupId, t.category.fallbackName)));
    } catch (err) {
        console.error("No se pudo mover el personaje:", err);
        showToast(t.move.failed(name));
    }
    notifyDataChanged();
}

/** Pregunta a qué categoría (o a la colección, si ya está en una) llevar el personaje, y lo mueve. */
export async function chooseCategory(id: number, name: string, fromGroupId: number | null): Promise<void> {
    const groups = (await openItems()).filter((i): i is Group => i.type === "group" && i.id !== fromGroupId);
    const options: PickerOption[] = groups.map(g => ({ id: g.id!, label: g.name }));
    if (fromGroupId !== null) options.unshift({ id: null, label: t.move.toCollection });
    if (options.length === 0) {
        announce(t.move.noCategories);
        return;
    }
    const choice = await openCategoryPicker(t.move.toCategory(name), options);
    if (choice) await moveToCategory(id, fromGroupId, choice.id);
}

// ---- crear

/** Crea una categoría vacía al final (o devuelve la que ya tiene ese nombre). Falla si un personaje suelto se llama igual. */
export async function createCategory(name: string): Promise<Group> {
    const items = await changeItems(current => createGroup(current, name));
    notifyDataChanged();
    return items.find((i): i is Group => i.type === "group" && i.name === name)!;
}

/** Crea o guarda una colección. Devuelve su id; abrirla o repintar es cosa de quien llama. */
export { saveCollection } from "../data/collectionStore.js";
