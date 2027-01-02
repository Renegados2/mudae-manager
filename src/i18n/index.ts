// Único punto de entrada de los textos. El idioma lo dice `<html lang>`, que pone la compilación (ver vite.config.ts).
// Los que no son inglés se descargan aparte; sus archivos no importan nada, o esta espera podría no terminar nunca.
import { en } from "./en.js";
import { LANGUAGES } from "./languages.js";

const lang = globalThis.document?.documentElement.lang;

/** Portada del idioma de la página: `/`, `/es/`… Los enlaces internos salen de aquí. */
export const home = `${LANGUAGES.find(language => language.code === lang)?.prefix ?? ""}/`;

export const t: typeof en = {
    ...en,
    ...(lang === "es" ? (await import("./es.js")).es
        : lang === "fr" ? (await import("./fr.js")).fr
        : lang === "pt-BR" ? (await import("./ptBr.js")).ptBr
        : {}),
};
