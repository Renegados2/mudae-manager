import { debug } from "../env.js";
// El proxy gratuito para FETCH más estable y sin registros
const CORS_PROXY = "https://images.weserv.nl/?url=";
export async function downloadImage(characterUrl) {
    // 1. Limpieza fundamental para Weserv: quitar "https://" o "http://" de la url de Mudae
    const cleanUrl = characterUrl.replace(/^https?:\/\//, '');
    for (let tries = 0; tries < 2; tries++) {
        try {
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 4000); // Subido a 4s por si es un .gif pesado
            // 2. IMPORTANTE: Usamos encodeURIComponent para empaquetar bien la URL
            const finalUrl = CORS_PROXY + encodeURIComponent(cleanUrl);
            const response = await fetch(finalUrl, {
                method: "GET",
                signal: controller.signal
                // Quitamos los custom headers (User-Agent) para evitar bloqueos del navegador
            });
            clearTimeout(timeoutId);
            if (response.status === 200) {
                const blob = await response.blob();
                if (debug) {
                    console.log(`Image download correctly for URL: ${characterUrl}`);
                }
                return blob;
            }
            else {
                console.log(`${tries + 1} try: Download error (status ${response.status})`);
            }
        }
        catch (error) {
            if (error.name === 'AbortError') {
                console.log(`${tries + 1} try: Timeout error (4s exceeded)`);
            }
            else {
                console.log(`${tries + 1} try: Exception during the download: ${error.message}`);
            }
        }
    }
    return null;
}
