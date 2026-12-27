import { notifyDataChanged } from "../../app/channels.js";
import { deleteCollection, getAll, restoreCollection, saveCollection } from "../../data/collectionStore.js";
import Collection, { COLLECTION_COLORS } from "../../domain/collection.js";
import { collectionStats } from "../../domain/stats.js";
import { t } from "../../i18n/index.js";
import { paintIcon } from "../collectionRail/collectionRail.js";
import { dialogButton, openDialog } from "../dialog/dialog.js";
import { showToast } from "../toast/toast.js";
import "./collectionDialog.css";

const ICON_SIZE = 128;

/** Recorta la imagen a un cuadrado y la reduce, para que la copia de seguridad no pese demasiado. */
async function readIcon(file: File): Promise<string> {
    const url = URL.createObjectURL(file);
    try {
        const img = new Image();
        img.src = url;
        await img.decode();
        const side = Math.min(img.naturalWidth, img.naturalHeight);
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = ICON_SIZE;
        canvas.getContext('2d')!.drawImage(
            img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, ICON_SIZE, ICON_SIZE);
        return canvas.toDataURL('image/webp', 0.85); // Safari no sabe crear WebP y devuelve PNG
    } finally {
        URL.revokeObjectURL(url);
    }
}

/**
 * Crea una colección (`null`) o edita la dada: nombre, color, imagen y borrado.
 * `open` abre una colección: la recién creada o la que se recupera con Deshacer.
 */
export function openCollectionDialog(collection: Collection | null, canDelete: boolean, open: (id: number) => void): void {
    const draft: Collection = collection
        ? { ...collection }
        : { name: '', color: COLLECTION_COLORS[Math.floor(Math.random() * COLLECTION_COLORS.length)] };

    const copy = document.createElement('p');
    copy.className = 'app-dialog-copy';
    copy.textContent = t.collections.copy;

    const form = document.createElement('form');
    form.className = 'collection-form';

    const icon = document.createElement('span');
    icon.className = 'rail-icon collection-preview';
    icon.setAttribute('aria-hidden', 'true');

    const nameField = document.createElement('label');
    nameField.className = 'collection-field';
    nameField.append(t.collections.name);
    const name = document.createElement('input');
    name.type = 'text';
    name.required = true;
    name.maxLength = 60;
    name.autocomplete = 'off';
    name.value = draft.name;
    nameField.append(name);
    const top = document.createElement('div');
    top.className = 'collection-top';
    top.append(icon, nameField);

    const colors = document.createElement('fieldset');
    colors.className = 'collection-colors';
    const legend = document.createElement('legend');
    legend.textContent = t.collections.color;
    colors.append(legend);
    // Una copia restaurada puede traer un color que no está en la lista: se ofrece también.
    const options = COLLECTION_COLORS.includes(draft.color) ? COLLECTION_COLORS : [draft.color, ...COLLECTION_COLORS];
    options.forEach((color, i) => {
        const input = document.createElement('input');
        input.type = 'radio';
        input.name = 'color';
        input.checked = color === draft.color;
        input.style.background = color;
        input.setAttribute('aria-label', t.collections.colorOption(i + 1));
        input.addEventListener('change', () => { draft.color = color; paint(); });
        colors.append(input);
    });

    const file = document.createElement('input');
    file.type = 'file';
    file.accept = 'image/*';
    file.hidden = true;
    const removeImage = dialogButton(t.collections.removeImage, 'btn-secondary', () => { draft.image = undefined; paint(); });
    const image = document.createElement('div');
    image.className = 'collection-image';
    image.setAttribute('role', 'group');
    image.setAttribute('aria-label', t.collections.image);
    image.append(dialogButton(t.collections.uploadImage, 'btn-secondary', () => file.click()), removeImage, file);

    const error = document.createElement('p');
    error.className = 'app-dialog-error';
    error.setAttribute('role', 'alert');
    error.hidden = true;
    const showError = (message: string) => { error.textContent = message; error.hidden = message === ''; };

    const save = dialogButton(collection ? t.collections.save : t.collections.create, 'btn-primary');
    save.type = 'submit';
    const actions = document.createElement('div');
    actions.className = 'app-dialog-actions';
    actions.append(save);
    if (collection && canDelete) {
        actions.append(dialogButton(t.collections.delete, 'btn-danger collection-delete', () => { void remove(collection.id!, collection.name); }));
    }
    form.append(top, colors, image, error, actions);

    function paint() {
        paintIcon(icon, draft);
        removeImage.hidden = !draft.image;
    }

    name.addEventListener('input', () => { draft.name = name.value; paint(); });
    file.addEventListener('change', async () => {
        const chosen = file.files?.[0];
        file.value = ''; // para poder elegir otra vez el mismo archivo
        if (!chosen) return;
        showError('');
        try {
            draft.image = await readIcon(chosen);
            paint();
        } catch (err) {
            console.error("collectionDialog: no se pudo leer la imagen:", err);
            showError(t.collections.imageFailed);
        }
    });

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        draft.name = name.value.trim();
        if (!draft.name) {
            name.focus();
            return;
        }
        save.disabled = true;
        try {
            const id = await saveCollection(draft);
            dialog.close();
            if (collection) notifyDataChanged();
            else open(id);
        } catch (err) {
            console.error("collectionDialog: no se pudo guardar:", err);
            save.disabled = false;
            showError(t.collections.saveFailed);
        }
    });

    async function remove(id: number, label: string) {
        try {
            const items = await getAll(id);
            const { characters } = collectionStats(items);
            if (characters > 0 && !confirm(t.collections.confirmDelete(label, characters))) return;
            const deleted = await deleteCollection(id);
            dialog.close();
            notifyDataChanged();
            showToast(t.collections.deleted(label), {
                duration: 10_000,
                action: {
                    label: t.collections.undo,
                    run: async () => {
                        try {
                            await restoreCollection(deleted);
                            open(id);
                            notifyDataChanged();
                            showToast(t.collections.restored(label));
                        } catch (err) {
                            console.error("collectionDialog: no se pudo deshacer:", err);
                            showToast(t.collections.undoFailed(label));
                        }
                    },
                },
            });
        } catch (err) {
            console.error("collectionDialog: no se pudo borrar:", err);
            showError(t.collections.deleteFailed(label));
        }
    }

    paint();
    const dialog = openDialog(collection ? t.collections.editTitle : t.collections.create, copy, form);
    name.focus();
}
