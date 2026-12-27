import { defineConfig } from "vitest/config";
import { railHtml, sidebarHtml } from "./src/components/sidebar/sidebar.js";
import { en } from "./src/i18n/en.js";

/** Rellena los `{{clave}}` de los HTML: la barra lateral compartida y los textos de `en.html`. */
const htmlTexts = {
    name: "html-texts",
    transformIndexHtml: {
        order: "pre" as const,
        handler(html: string, { path }: { path: string }) {
            const current = path === "/index.html" ? "/" : path.replace(/\.html$/, "");
            const sidebar = sidebarHtml.replace(`class="nav-item" href="${current}"`, `class="nav-item is-active" href="${current}"`);
            return html.replace("{{rail}}", railHtml).replace("{{sidebar}}", () => sidebar).replace(/\{\{(\w+)\}\}/g, (_, key: string) => {
                if (!(key in en.html)) throw new Error(`Falta el texto "${key}" en src/i18n/en.ts`);
                return en.html[key as keyof typeof en.html];
            });
        },
    },
};

export default defineConfig({
    appType: "mpa",
    plugins: [htmlTexts],
    // IndexedDB guarda los datos por origen: con otro puerto la colección parecería vacía.
    server: { port: 3000, strictPort: true },
    preview: { port: 3000, strictPort: true },
    build: {
        rollupOptions: { input: ["index.html", "import.html", "404.html"] },
    },
    test: {
        include: ["tests/**/*.test.mjs"],
        setupFiles: ["tests/_shared/setup.mjs"],
    },
});
