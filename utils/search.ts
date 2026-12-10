/** Minúsculas, sin tildes/diacríticos y con los espacios colapsados: "  Émilia  Tan " -> "emilia tan". */
export function normalizeText(text: string): string {
    return text
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/\s+/g, " ")
        .trim();
}

/** true si TODAS las palabras de la búsqueda aparecen (en cualquier orden) dentro del texto. Búsqueda vacía = todo coincide. */
export function matchesQuery(query: string, text: string): boolean {
    const words = normalizeText(query).split(" ").filter(Boolean);
    if (words.length === 0) return true;
    const haystack = normalizeText(text);
    return words.every(word => haystack.includes(word));
}
