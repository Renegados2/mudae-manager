import Character from "./character.js";
import { CollectionWithItems } from "./collection.js";
import DashboardItem from "./dashboardItem.js";

const APP = "mudae-manager";
const VERSION = 1;
const MAX_IMAGE_LENGTH = 300_000;

/** Por qué no vale un archivo: no es una copia, la hizo una versión más nueva o tiene datos que no cuadran. */
export type BackupProblem = "notBackup" | "newer" | "damaged";

export class BackupError extends Error {
    constructor(readonly problem: BackupProblem, detail = "") {
        super(`${problem} ${detail}`.trim());
    }
}

const isHttps = (url: string) => /^https:\/\//i.test(url);
const isIcon = (image: string) => image.length <= MAX_IMAGE_LENGTH && /^data:image\/(png|webp|jpeg);base64,[a-z0-9+/=]+$/i.test(image);

/**
 * Texto del archivo de copia: todas las colecciones, sin ids ni posiciones (el orden es el de las listas).
 * Lo que `parseBackup` rechazaría se sanea aquí, para que una copia propia siempre se pueda restaurar.
 */
export function buildBackup(content: readonly CollectionWithItems[], now: Date): string {
    const character = ({ name, kakera, imgUrl }: Character) => ({
        name,
        kakera: Number.isFinite(kakera) && kakera >= 0 ? kakera : 0,
        imgUrl: isHttps(imgUrl ?? "") ? imgUrl : "",
    });
    return JSON.stringify({
        app: APP,
        version: VERSION,
        exportedAt: now.toISOString(),
        collections: content.map(({ collection, items }) => ({
            name: collection.name,
            color: collection.color,
            image: collection.image,
            items: items.map(item => item.type === "group"
                ? { type: item.type, name: item.name, characters: item.characters.map(character) }
                : { type: item.type, ...character(item) }),
        })),
    });
}

/** Valida el archivo entero antes de que nadie toque los datos. Copia campo a campo: lo desconocido no pasa. */
export function parseBackup(text: string): CollectionWithItems[] {
    let data: unknown;
    try {
        data = JSON.parse(text);
    } catch {
        throw new BackupError("notBackup");
    }
    if (!isObject(data) || data.app !== APP || typeof data.version !== "number") throw new BackupError("notBackup");
    if (data.version > VERSION) throw new BackupError("newer");

    const collections = list(data.collections, "collections");
    if (collections.length === 0) throw new BackupError("damaged", "collections");
    return collections.map((value, i) => {
        const raw = object(value, `collections[${i}]`);
        const color = filledText(raw.color, "color");
        if (!/^#[0-9a-f]{6}$/i.test(color)) throw new BackupError("damaged", "color");
        const image = raw.image === undefined ? undefined : filledText(raw.image, "image");
        if (image !== undefined && !isIcon(image)) throw new BackupError("damaged", "image");
        return {
            collection: { name: filledText(raw.name, "name"), color, ...(image && { image }) },
            items: list(raw.items, "items").map(parseItem),
        };
    });
}

function parseItem(value: unknown): DashboardItem {
    const raw = object(value, "item");
    if (raw.type === "character") return { type: "character", ...parseCharacter(raw) };
    if (raw.type === "group") {
        return { type: "group", name: filledText(raw.name, "name"), characters: list(raw.characters, "characters").map(parseCharacter) };
    }
    throw new BackupError("damaged", "type");
}

function parseCharacter(value: unknown): Character {
    const raw = object(value, "character");
    if (typeof raw.kakera !== "number" || !Number.isFinite(raw.kakera) || raw.kakera < 0) throw new BackupError("damaged", "kakera");
    if (typeof raw.imgUrl !== "string" || (raw.imgUrl !== "" && !isHttps(raw.imgUrl))) throw new BackupError("damaged", "imgUrl");
    return { name: filledText(raw.name, "name"), kakera: raw.kakera, imgUrl: raw.imgUrl };
}

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null;

function object(value: unknown, what: string): Record<string, unknown> {
    if (!isObject(value)) throw new BackupError("damaged", what);
    return value;
}

function list(value: unknown, what: string): unknown[] {
    if (!Array.isArray(value)) throw new BackupError("damaged", what);
    return value;
}

function filledText(value: unknown, what: string): string {
    if (typeof value !== "string" || value.trim() === "") throw new BackupError("damaged", what);
    return value;
}
