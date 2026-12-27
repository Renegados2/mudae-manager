/**
 * Pide al navegador que no borre los datos cuando le falte espacio. Chrome decide solo; Firefox pregunta, así que se
 * llama cuando el usuario acaba de guardar algo, no al abrir la página. Si dice que no, todo sigue funcionando.
 */
export function keepData(): void {
    navigator.storage?.persist?.().catch(() => undefined);
}
