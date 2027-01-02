export interface ListFilter {
    /** Solo waifus o solo husbandos. */
    gender: "" | "w" | "h";
    /** Solo de juegos o solo de anime y manga. */
    source: "" | "g" | "a";
    series: string;
}

/** Comando `$mm…` que pide a Mudae la lista filtrada, con las letras de siempre (`i-ks`: solo enlaces, con kakera). */
export function buildListCommand({ gender, source, series }: ListFilter): string {
    const name = series.trim().replace(/\s+/g, " ");
    return `$mm${gender}${source}i-ks${name ? ` ${name}` : ""}`;
}
