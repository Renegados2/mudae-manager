import { defineConfig } from "vitest/config";

export default defineConfig({
    appType: "mpa",
    // IndexedDB guarda los datos por origen: con otro puerto la colección parecería vacía.
    server: { port: 3000, strictPort: true },
    preview: { port: 3000, strictPort: true },
    build: {
        rollupOptions: { input: ["index.html", "import.html"] },
    },
    test: {
        include: ["tests/**/*.test.mjs"],
        setupFiles: ["tests/_shared/setup.mjs"],
    },
});
