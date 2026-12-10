/** Minúsculas, sin tildes/diacríticos y con los espacios colapsados: "  Émilia  Tan " -> "emilia tan". */
export function normalizeText(text: string): string {
    return text
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/\s+/g, " ")
        .trim();
}

/**
 * true si lo buscado está contenido, con las letras seguidas, en alguno de los nombres de `text`
 * (sin distinguir mayúsculas ni tildes). `text` puede traer varios nombres separados por salto de línea
 * (una categoría y sus personajes): se comparan uno a uno, nunca a caballo entre dos. Búsqueda vacía = todo coincide.
 */
export function matchesQuery(query: string, text: string): boolean {
    const needle = normalizeText(query);
    if (needle === "") return true;
    return text.split("\n").some(name => normalizeText(name).includes(needle));
}
