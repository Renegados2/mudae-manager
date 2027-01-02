/**
 * `/?example`: la web con personajes inventados, para probarla sin tener una lista. Usa su propia base de datos (ver data/db.ts),
 * así que nunca se mezcla con la colección del visitante; se sale yendo a `/`. El script de `index.html` mira lo mismo.
 */
export const isExample = new URLSearchParams(globalThis.location?.search).has("example");
