import { readAll, replaceAll } from "../data/collectionStore.js";
import { COLLECTION_COLORS } from "../domain/collection.js";
import { t } from "../i18n/index.js";

/** Sin imagen: se pintan con un dibujo y su inicial (ver lib/characterImage.ts). Todos los nombres son inventados. */
const character = (name: string, kakera: number, position: number) => ({ type: "character" as const, name, kakera, position, imgUrl: "" });
const group = (name: string, position: number, characters: ReturnType<typeof character>[]) =>
    ({ type: "group" as const, name, position, characters });

const items = [
    character("Aria Vellum", 412, 1),
    character("Bruno Castell", 958, 2),
    group(t.collections.exampleCategories.favorites, 3, [
        character("Nyra Solis", 1240, 1),
        character("Captain Orlo", 876, 2),
        character("Mimi Thistle", 655, 3),
    ]),
    character("Kestrel Vane", 233, 4),
    character("Doctor Pim", 87, 5),
    character("Luma Hart", 1502, 6),
    group(t.collections.exampleCategories.villains, 7, [
        character("Morrow the Grey", 730, 1),
        character("Vex Calder", 344, 2),
    ]),
    character("Sable Quinn", 521, 8),
    character("Tobin Reed", 149, 9),
    character("Iris Fenwick", 780, 10),
    character("Old Barnaby", 64, 11),
    character("Yuki Marlow", 1105, 12),
    character("Rook Ashford", 298, 13),
];

/** Rellena el ejemplo la primera vez, o si el visitante lo ha dejado vacío. Lo que haya cambiado en él se conserva. */
export async function seedExample(): Promise<void> {
    const saved = await readAll();
    if (saved.length > 1 || saved[0].items.length > 0) return;
    await replaceAll([{ collection: { name: t.collections.exampleName, color: COLLECTION_COLORS[0], position: 1 }, items }]);
}
