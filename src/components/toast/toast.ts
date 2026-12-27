import { announce } from "../../lib/announce.js";
import { t } from "../../i18n/index.js";
import { isTypingTarget } from "../../lib/keys.js";
import "./toast.css";

/** Clave de sessionStorage del aviso que se deja para la página siguiente (p. ej. el resumen de importar). */
const QUEUED_KEY = "mudae:queued-toast";
const DEFAULT_DURATION_MS = 6000;
const LEAVE_MS = 200;
const ANNOUNCE_DELAY_MS = 500;

/** sessionStorage puede no existir o lanzar al acceder (modo privado, cookies bloqueadas): entonces no hay aviso. */
function storage(): Storage | null {
    try {
        return window.sessionStorage;
    } catch {
        return null;
    }
}

export interface QueuedToast {
    message: string;
    /** Lo que haga falta en la página siguiente para ofrecer una acción (una función no se puede guardar). */
    data?: unknown;
}

/** Guarda un aviso para la próxima página que llame a `takeQueuedToast`. Devuelve false si no se puede guardar. */
export function queueToast(message: string, data?: unknown): boolean {
    try {
        const s = storage();
        s?.setItem(QUEUED_KEY, JSON.stringify({ message, data } satisfies QueuedToast));
        return s !== null;
    } catch {
        return false; // sin almacenamiento: se pierde el aviso, pero lo demás sigue funcionando
    }
}

/** Devuelve (y borra) el aviso que dejó la página anterior, si lo hay. */
export function takeQueuedToast(): QueuedToast | null {
    try {
        const s = storage();
        const queued = s?.getItem(QUEUED_KEY);
        s?.removeItem(QUEUED_KEY);
        return queued ? JSON.parse(queued) as QueuedToast : null;
    } catch {
        return null;
    }
}

export interface ToastAction {
    label: string;
    run: () => void;
}

/** Cierra el aviso que se está viendo. */
let dismissCurrent = () => {};

/**
 * Aviso breve no bloqueante abajo a la derecha. Se oculta solo a los `duration` ms; el contador se pausa
 * mientras el ratón o el foco están encima. Mientras se ve, `Ctrl+Z` ejecuta su acción.
 * Lo lee el lector de pantalla vía `announce`.
 */
export function showToast(message: string, { duration = DEFAULT_DURATION_MS, action }: { duration?: number; action?: ToastAction } = {}): void {
    dismissCurrent();
    document.querySelector('.toast')?.remove();

    const toast = document.createElement('div');
    toast.className = 'toast';
    // El texto lo anuncia la región aria-live compartida; si el toast también fuese una región viva se leería dos veces.
    toast.setAttribute('role', 'status');
    toast.setAttribute('aria-live', 'off');

    const text = document.createElement('p');
    text.className = 'toast-text';
    text.textContent = message;

    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'toast-close';
    close.textContent = '×';
    close.title = t.toast.dismiss;
    close.setAttribute('aria-label', t.toast.dismissLabel);

    toast.append(text);
    if (action) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'toast-action';
        button.textContent = action.label;
        button.addEventListener('click', () => { hide(); action.run(); });
        toast.append(button);
    }
    toast.append(close);
    document.body.appendChild(toast);
    // Recién cargada la página, la región aria-live aún no existe: si se crea y se llena a la vez, el lector
    // suele ignorarla. Se crea vacía y el texto llega un poco después.
    announce('');
    window.setTimeout(() => announce(message), ANNOUNCE_DELAY_MS);

    let timer: number | undefined;
    let hovered = false;
    let focused = false;

    const hide = () => {
        window.clearTimeout(timer);
        document.removeEventListener('keydown', onUndoKey);
        if (toast.classList.contains('is-leaving')) return;
        toast.classList.add('is-leaving');
        window.setTimeout(() => toast.remove(), LEAVE_MS);
    };
    const schedule = () => {
        window.clearTimeout(timer);
        if (!hovered && !focused) timer = window.setTimeout(hide, duration);
    };

    const onUndoKey = (e: KeyboardEvent) => {
        if (e.key.toLowerCase() !== 'z' || !(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey || isTypingTarget(e.target)) return;
        e.preventDefault();
        hide();
        action?.run();
    };
    if (action) document.addEventListener('keydown', onUndoKey);
    dismissCurrent = hide;

    toast.addEventListener('mouseenter', () => { hovered = true; schedule(); });
    toast.addEventListener('mouseleave', () => { hovered = false; schedule(); });
    toast.addEventListener('focusin', () => { focused = true; schedule(); });
    toast.addEventListener('focusout', () => { focused = false; schedule(); });
    close.addEventListener('click', hide);
    schedule();
}
