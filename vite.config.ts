import obfuscator from "javascript-obfuscator";
import { defineConfig } from "vitest/config";
import { menuButtonHtml, railHtml, sidebarHtml, topbarHtml } from "./src/components/sidebar/sidebar.js";
import { en } from "./src/i18n/en.js";
import { enPages } from "./src/i18n/enPages.js";
import { serviceWorker } from "./src/lib/serviceWorker.js";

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
    <link rel="manifest" href="/manifest.webmanifest">
    <meta name="theme-color" content="#2b2d31">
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

/** Archivos de `public/` que hacen falta para usar la web sin conexión. */
const OFFLINE_PUBLIC = ["/manifest.webmanifest", "/favicon.ico", "/apple-touch-icon.png", "/assets/logo.svg", "/assets/kakera.webp",
    "/assets/icon-192.png", "/assets/icon-512.png"];

/** Escribe `sw.js` con la lista de lo compilado. Su nombre de caché cambia con cualquier cambio en las páginas o en sus archivos. */
const offline = {
    name: "offline",
    apply: "build" as const,
    generateBundle: {
        order: "post" as const,
        handler(this: { emitFile(file: { type: "asset"; fileName: string; source: string }): string }, _: unknown, bundle: Record<string, object>) {
            const files = [...OFFLINE_PUBLIC];
            let content = "";
            for (const [name, output] of Object.entries(bundle).sort(([a], [b]) => a.localeCompare(b))) {
                if (name === "404.html") continue;
                // Las direcciones sin .html, como las sirve Cloudflare: una respuesta redirigida no sirve para abrir una página.
                files.push("/" + name.replace(/(^|\/)index\.html$/, "$1").replace(/\.html$/, ""));
                content += name.endsWith(".html") ? String((output as { source?: unknown }).source) : name;
            }
            let hash = 0;
            for (let i = 0; i < content.length; i++) hash = (hash * 31 + content.charCodeAt(i)) >>> 0;
            this.emitFile({ type: "asset", fileName: "sw.js", source: serviceWorker(hash.toString(36), files) });
        },
    },
};

export default defineConfig({
    appType: "mpa",
    plugins: [htmlTexts, protectBuild, offline],
    // IndexedDB guarda los datos por origen: con otro puerto la colección parecería vacía.
    server: { port: 3000, strictPort: true },
    preview: { port: 3000, strictPort: true },
    build: {
        assetsDir: "static", // nombres con hash: public/_headers deja que el navegador los guarde para siempre
        rollupOptions: { output: { postBanner: `/*! ${NOTICE} */` }, input: ["index.html", "import.html", "404.html", "guides/export-mudae-list.html", "guides/sort-mudae-harem.html"] },
    },
    test: {
        include: ["tests/**/*.test.mjs"],
        setupFiles: ["tests/_shared/setup.mjs"],
    },
});
