import obfuscator from "javascript-obfuscator";
import { defineConfig } from "vitest/config";
import { menuButtonHtml, railHtml, sidebarHtml, topbarHtml } from "./src/components/sidebar/sidebar.js";
import { en } from "./src/i18n/en.js";
import { enPages } from "./src/i18n/enPages.js";

const texts: Record<string, string> = { ...en.html, ...enPages };

/** Etiquetas para la tarjeta que sale al compartir el enlace. Reutilizan el título, la descripción y la dirección de la página. */
function openGraph(html: string): string {
    const [title, description, url] = [/<title>(.*?)<\/title>/, /name="description" content="(.*?)"/, /rel="canonical" href="(.*?)"/]
        .map((pattern) => html.match(pattern)?.[1]);
    if (!title || !description || !url) return ""; // 404: no se comparte
    const image = new URL("/assets/og.png", url).href;
    return `<meta property="og:type" content="website">
    <meta property="og:site_name" content="Mudae Manager">
    <meta property="og:title" content="${title}">
    <meta property="og:description" content="${description}">
    <meta property="og:url" content="${url}">
    <meta property="og:image" content="${image}">
    <meta property="og:image:width" content="1200">
    <meta property="og:image:height" content="630">
    <meta property="og:image:alt" content="${texts.introImageAlt}">
    <meta name="twitter:card" content="summary_large_image">
`;
}

/** Rellena los `{{clave}}` de los HTML: la barra lateral compartida y los textos de `en.html` y `enPages`; añade Open Graph. */
const htmlTexts = {
    name: "html-texts",
    transformIndexHtml: {
        order: "pre" as const,
        handler(html: string, { path }: { path: string }) {
            const current = path === "/index.html" ? "/" : path.replace(/\.html$/, "");
            const sidebar = sidebarHtml.replace(`class="nav-item" href="${current}"`, `class="nav-item is-active" href="${current}"`);
            const filled = html.replace("{{rail}}", railHtml).replace("{{sidebar}}", () => sidebar)
                .replace("{{topbar}}", topbarHtml).replace("{{menu}}", menuButtonHtml).replace(/\{\{(\w+)\}\}/g, (_, key: string) => {
                if (!(key in texts)) throw new Error(`Falta el texto "${key}" en src/i18n/`);
                return texts[key];
            });
            return filled.replace("</head>", () => `    <link rel="apple-touch-icon" href="/apple-touch-icon.png">
    ${openGraph(filled)}</head>`);
        },
    },
};

/** Aviso de derechos en la web publicada: en cada página y al principio de cada archivo JavaScript. */
const NOTICE = `${en.html.rights} This site and its code may not be copied, cloned or redistributed, by hand or with automated tools (including AI), without written permission.`;

/** Lógica propia que se publica ofuscada. El arrastre y el pintado no: se notaría al usarlos. */
const PROTECTED = /\/src\/domain\/(parser|importDiff|operations|sortCommand)\.ts$/;

/**
 * Solo al compilar la web: el código fuente, `npm run dev` y los tests siguen siendo legibles. Encarece copiar la lógica, no lo
 * impide: todo lo que llega al navegador se puede acabar leyendo.
 */
const protectBuild = {
    name: "protect-build",
    apply: "build" as const,
    enforce: "post" as const,
    transform(code: string, id: string) {
        if (!PROTECTED.test(id)) return;
        const result = obfuscator.obfuscate(code, {
            target: "browser-no-eval",
            seed: 1, // mismo código, mismo archivo: el navegador puede seguir usando el que tiene guardado
            stringArray: true,
            stringArrayThreshold: 1,
            stringArrayEncoding: ["rc4"],
            stringArrayWrappersCount: 2,
            stringArrayWrappersType: "function",
            splitStrings: true,
            splitStringsChunkLength: 5,
            transformObjectKeys: true,
            numbersToExpressions: true,
            controlFlowFlattening: true,
            controlFlowFlatteningThreshold: 1,
        });
        return { code: result.getObfuscatedCode(), map: null };
    },
    transformIndexHtml(html: string) {
        // Los comentarios de los scripts escritos en el HTML explican el código: no se publican.
        return html.replace(/^[ \t]*\/\/.*\r?\n/gm, "").replace("<head>", () => `<head>\n    <!-- ${NOTICE} -->`);
    },
};

export default defineConfig({
    appType: "mpa",
    plugins: [htmlTexts, protectBuild],
    // IndexedDB guarda los datos por origen: con otro puerto la colección parecería vacía.
    server: { port: 3000, strictPort: true },
    preview: { port: 3000, strictPort: true },
    build: {
        assetsDir: "static", // nombres con hash: public/_headers deja que el navegador los guarde para siempre
        rollupOptions: { output: { postBanner: `/*! ${NOTICE} */` }, input: ["index.html", "import.html", "custom-character.html", "404.html", "guides/export-mudae-list.html", "guides/sort-mudae-harem.html"] },
    },
    test: {
        include: ["tests/**/*.test.mjs"],
        setupFiles: ["tests/_shared/setup.mjs"],
    },
});
