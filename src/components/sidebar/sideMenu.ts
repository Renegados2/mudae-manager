import { currentChannelId } from "../../app/channels.js";

/**
 * Cierra el menú lateral del móvil al elegir adónde ir. Abrirlo, cerrarlo tocando fuera y devolver el foco lo hace el
 * navegador (es un popover, ver sidebar.ts). Cambiar de colección no lo cierra: deja ver las categorías de la nueva.
 */
export function mountSideMenu(menu: HTMLElement | null): void {
    if (!menu || typeof menu.hidePopover !== "function") return;
    const close = () => menu.hidePopover();

    menu.querySelector(".sidebar-nav")?.addEventListener("click", (e) => {
        if (e.target instanceof Element && e.target.closest("a")) close();
    });
    // Crear una categoría la abre sin pulsar ningún enlace.
    window.addEventListener("hashchange", () => { if (currentChannelId() !== null) close(); });
    // Al girar la pantalla, la barra vuelve a la página: no puede quedarse abierta como menú.
    window.matchMedia("(min-width: 901px)").addEventListener("change", close);
}
