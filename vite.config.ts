/// <reference types="node" />
import obfuscator from "javascript-obfuscator";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { normalizePath, type ViteDevServer } from "vite";
import { defineConfig } from "vitest/config";
import { footerHtml, menuButtonHtml, railHtml, sidebarHtml, topbarHtml } from "./src/components/sidebar/sidebar.js";
import { en } from "./src/i18n/en.js";
import { enPages } from "./src/i18n/enPages.js";
import { esPages } from "./src/i18n/esPages.js";
import { frPages } from "./src/i18n/frPages.js";
import { LANGUAGES } from "./src/i18n/languages.js";
import { ptBrPages } from "./src/i18n/ptBrPages.js";
import { serviceWorker } from "./src/lib/serviceWorker.js";

type Language = (typeof LANGUAGES)[number];

const TEXTS: Record<Language["code"], Record<string, string>> = { en: { ...en.html, ...enPages }, es: esPages, fr: frPages, "pt-BR": ptBrPages };
const SITE = "https://mudae.renega2.com";
const PAGES = ["index.html", "import.html", "404.html", "guides/export-mudae-list.html", "guides/sort-mudae-harem.html"];

/** El idioma de una página según su ruta: `/es/import.html` es español. */
const languageOf = (path: string): Language => LANGUAGES.find(language => language.prefix !== "" && path.startsWith(`${language.prefix}/`)) ?? LANGUAGES[0];

/**
 * Recuerda el idioma elegido. Solo la app en inglés (`/` e `/import`, donde empieza quien escribe la dirección o abre la web
 * instalada) lleva a ese idioma; un enlace a otro idioma se respeta. Los buscadores no guardan nada, así que ven cada página.
 */
const languageScript = `<script>
        (function () {
            var page = document.documentElement.lang;
            var path = location.pathname;
            var prefixes = ${JSON.stringify(Object.fromEntries(LANGUAGES.map(language => [language.code, language.prefix])))};
            try {
                var saved = localStorage.getItem("mudae:lang");
                if (!saved && page !== "en") localStorage.setItem("mudae:lang", page);
                if (page === "en" && prefixes[saved] && (path === "/" || path === "/import")) location.replace(prefixes[saved] + path + location.search + location.hash);
            } catch (e) { }
            document.addEventListener("click", function (event) {
                var link = event.target.closest && event.target.closest("a[data-lang]");
                if (!link) return;
                try { localStorage.setItem("mudae:lang", link.dataset.lang); } catch (e) { }
                link.search = location.search;
                link.hash = location.hash;
            });
        })();
    </script>`;

/** Etiquetas para la tarjeta que sale al compartir el enlace. Reutilizan el título, la descripción y la dirección de la página. */
function openGraph(html: string, language: Language): string {
    const [title, description, url] = [/<title>(.*?)<\/title>/, /name="description" content="(.*?)"/, /rel="canonical" href="(.*?)"/]
        .map((pattern) => html.match(pattern)?.[1]);
    if (!title || !description || !url) return ""; // 404: no se comparte
    const image = new URL("/assets/og.png", url).href;
    const path = new URL(url).pathname.slice(language.prefix.length);
    const alternates = [...LANGUAGES.map(({ code, prefix }) => [code, prefix] as const), ["x-default", ""] as const]
        .map(([code, prefix]) => `<link rel="alternate" hreflang="${code}" href="${SITE}${prefix}${path}">`);
    return `${alternates.join("\n    ")}
    <meta property="og:locale" content="${language.ogLocale}">
    <meta property="og:type" content="website">
    <meta property="og:site_name" content="Mudae Manager">
    <meta property="og:title" content="${title}">
    <meta property="og:description" content="${description}">
    <meta property="og:url" content="${url}">
    <meta property="og:image" content="${image}">
    <meta property="og:image:width" content="1200">
    <meta property="og:image:height" content="630">
    <meta property="og:image:alt" content="${TEXTS[language.code].introImageAlt}">
    <meta name="twitter:card" content="summary_large_image">
`;
}

/**
 * Rellena los `{{clave}}` de los HTML (la barra lateral compartida y los textos de cada idioma), lleva los enlaces internos y la
 * dirección canónica a la carpeta del idioma y añade el selector de idioma, las versiones de cada página y Open Graph.
 */
const htmlTexts = {
    name: "html-texts",
    transformIndexHtml: {
        order: "pre" as const,
        handler(html: string, { path }: { path: string }) {
            const language = languageOf(path);
            const texts = TEXTS[language.code];
            const page = path.slice(language.prefix.length);
            const current = page === "/index.html" ? "/" : page.replace(/\.html$/, "");
            const sidebar = sidebarHtml.replace(`class="nav-item" href="${current}"`, `class="nav-item is-active" href="${current}"`);
            const languages = LANGUAGES.map(({ code, prefix, name }) => `<a href="${prefix}${current === "/404" ? "/" : current}" hreflang="${code}" lang="${code}" data-lang="${code}"${code === language.code ? ' aria-current="true"' : ""}>${name}</a>`).join("");
            const filled = html.replace("</main>", () => `</main>\n${footerHtml}`).replace("{{rail}}", railHtml).replace("{{sidebar}}", () => sidebar)
                .replace("{{topbar}}", topbarHtml).replace("{{menu}}", menuButtonHtml).replace(/\{\{(\w+)\}\}/g, (_, key: string) => {
                    if (!(key in texts)) throw new Error(`Falta el texto "${key}" (${language.code}) en src/i18n/`);
                    return texts[key];
                })
                .replace('<html lang="en">', `<html lang="${language.code}">`)
                .replace(/href="\/(import|guides\/[\w-]+|\?example)?"/g, (_, target = "") => `href="${language.prefix}/${target}"`)
                .replace(/(rel="canonical" href="|"url": ")https:\/\/mudae\.renega2\.com/g, `$1${SITE}${language.prefix}`)
                .replace("<!--languages-->", () => languages);
            return filled.replace("<head>", () => `<head>\n    ${languageScript}`).replace("</head>", () => `    <link rel="apple-touch-icon" href="/apple-touch-icon.png">
    <link rel="manifest" href="/manifest.webmanifest">
    <meta name="theme-color" content="#2b2d31">
    ${openGraph(filled, language)}</head>`);
        },
    },
};

/** Las páginas de los otros idiomas no existen en disco: salen del mismo HTML que las inglesas. */
const sources = new Map(LANGUAGES.filter(language => language.prefix !== "").flatMap(language =>
    PAGES.map(page => [normalizePath(resolve(language.prefix.slice(1), page)), resolve(page)] as const)));

const localizedPages = {
    name: "localized-pages",
    enforce: "pre" as const,
    resolveId: (id: string) => sources.has(normalizePath(id)) ? normalizePath(id) : undefined,
    load: (id: string) => sources.has(id) ? readFileSync(sources.get(id)!, "utf8") : undefined,
    // En `npm run dev`: `/es/import` sirve import.html con los textos en español.
    configureServer(server: ViteDevServer) {
        server.middlewares.use(async (request, response, next) => {
            const url = request.url ?? "/";
            const path = url.split("?")[0];
            const language = languageOf(path);
            const rest = path.slice(language.prefix.length + 1).replace(/\.html$/, "");
            const page = `${rest === "" ? "index" : rest}.html`;
            if (language.prefix === "" || !PAGES.includes(page)) return next();
            try {
                const html = await server.transformIndexHtml(`${language.prefix}/${page}`, readFileSync(resolve(page), "utf8"), url);
                response.setHeader("Content-Type", "text/html");
                response.end(html);
            } catch (error) {
                next(error);
            }
        });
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
                if (name.endsWith("404.html")) continue;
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
    plugins: [localizedPages, htmlTexts, protectBuild, offline],
    // IndexedDB guarda los datos por origen: con otro puerto la colección parecería vacía.
    server: { port: 3000, strictPort: true },
    preview: { port: 3000, strictPort: true },
    build: {
        assetsDir: "static", // nombres con hash: public/_headers deja que el navegador los guarde para siempre
        rollupOptions: { output: { postBanner: `/*! ${NOTICE} */` }, input: [...PAGES.map(page => resolve(page)), ...sources.keys()] },
    },
    test: {
        include: ["tests/**/*.test.mjs"],
        setupFiles: ["tests/_shared/setup.mjs"],
    },
});
