import Character from "./character.js";

const CORS_PROXY = "https://images.weserv.nl/?url=";
const SUFFIX = "&n=-1";

export interface ParsedList {
    /** Personajes reconocidos, cada nombre una sola vez. */
    characters: Character[];
    /** Líneas con texto que no son un personaje. */
    unrecognized: string[];
}

/** Lee el texto de `$mmi-ks`: una línea por personaje, `Nombre 1.884 ka - https://…`. */
export function parseCharacterList(rawInput: string): ParsedList {
    const characters = new Map<string, Character>();
    const unrecognized: string[] = [];
    for (const rawLine of rawInput.split("\n")) {
        // Espacios de ancho cero que Discord puede dejar al copiar; los demás espacios especiales ya entran en \s.
        const line = rawLine.replace(/[\u200b\u2060\ufeff]/g, "").trim();
        // Al copiar de Discord, cada enlace puede traer debajo una línea suelta "Imgur".
        if (line === "" || /^imgur$/i.test(line)) continue;
        const character = parseLine(line);
        if (!character) unrecognized.push(line);
        else if (!characters.has(character.name)) characters.set(character.name, character);
    }
    return { characters: [...characters.values()], unrecognized };
}

function parseLine(line: string): Character | null {
    // Discord escribe <https://…> cuando el enlace no lleva vista previa.
    // El último guion antes del enlace es el separador: un nombre puede llevar " - " dentro.
    const parts = /^(.+)\s-\s+https?:\/\/(\S+)$/i.exec(line.replace(/<(https?:\/\/[^\s>]+)>$/i, "$1"));
    if (!parts) return null;
    const text = parts[1].trim();
    const imgUrl = CORS_PROXY + encodeURIComponent(parts[2].replace(/^imgur\.com\//i, "i.imgur.com/")) + SUFFIX;

    // Miles con punto o con coma, según el idioma de Mudae.
    const withKakera = /^(.+?)\s+(\d+|\d{1,3}(?:[.,]\d{3})+)\s*ka$/i.exec(text);
    if (withKakera) return { name: withKakera[1], kakera: Number(withKakera[2].replace(/[.,]/g, "")), imgUrl };
    // Hay un kakera, pero no se entiende: mejor enseñar la línea que guardar un nombre equivocado.
    if (/(^|\s)[\d.,]+\s*ka$/i.test(text)) return null;
    // Sin kakera (lista pedida sin él): el nombre se guarda entero.
    return { name: text, kakera: 0, imgUrl };
}
