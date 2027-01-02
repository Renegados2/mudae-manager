/**
 * Idiomas de la web, los cuatro de Mudae. El inglés está en la raíz y los demás en su carpeta, con las mismas páginas.
 * Lo usan la app y `vite.config.ts`.
 */
export const LANGUAGES = [
    { code: "en", prefix: "", name: "English", ogLocale: "en_US" },
    { code: "es", prefix: "/es", name: "Español", ogLocale: "es_ES" },
    { code: "fr", prefix: "/fr", name: "Français", ogLocale: "fr_FR" },
    { code: "pt-BR", prefix: "/pt-br", name: "Português (BR)", ogLocale: "pt_BR" },
] as const;
