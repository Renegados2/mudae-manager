let region: HTMLElement | null = null;
let toggle = false;

/** Texto para lectores de pantalla (región aria-live educada, invisible). */
export function announce(message: string): void {
    if (!region || !region.isConnected) {
        region = document.createElement("div");
        region.setAttribute("role", "status");
        region.setAttribute("aria-live", "polite");
        region.setAttribute("aria-atomic", "true");
        region.style.cssText =
            "position:absolute;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;border:0";
        document.body.appendChild(region);
    }
    // Un espacio final alterno hace que un mensaje idéntico seguido vuelva a anunciarse.
    toggle = !toggle;
    region.textContent = message + (toggle ? "" : " ");
}
