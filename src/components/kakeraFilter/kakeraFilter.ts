import { KakeraRange } from "../../domain/search.js";
import { t } from "../../i18n/index.js";
import "./kakeraFilter.css";

export interface KakeraFilter {
    range(): KakeraRange;
    active(): boolean;
    /** Vacía el rango sin avisar: quien llama vuelve a filtrar. */
    reset(): void;
}

/** Botón con un panel de mínimo y máximo de kakera, dentro de `bar`. `onChange` se llama al teclear. */
export function mountKakeraFilter(bar: HTMLElement, onChange: () => void): KakeraFilter {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'view-btn range-btn';
    button.setAttribute('aria-expanded', 'false');
    button.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 5h18l-7 8v6l-4-2v-4z"></path></svg>';

    const panel = document.createElement('div');
    panel.className = 'range-panel';
    panel.setAttribute('role', 'group');
    panel.setAttribute('aria-label', t.range.title);
    panel.hidden = true;

    const field = (label: string) => {
        const wrapper = document.createElement('label');
        const input = document.createElement('input');
        input.type = 'number';
        input.min = '0';
        input.inputMode = 'numeric';
        wrapper.append(label, input);
        panel.append(wrapper);
        input.addEventListener('input', () => { describe(); onChange(); });
        return input;
    };
    const min = field(t.range.min);
    const max = field(t.range.max);
    const clear = document.createElement('button');
    clear.type = 'button';
    clear.className = 'btn-secondary';
    clear.textContent = t.range.clear;
    panel.append(clear);

    const value = (input: HTMLInputElement) => input.value === '' ? null : Number(input.value);
    const range = (): KakeraRange => ({ min: value(min), max: value(max) });
    const active = () => min.value !== '' || max.value !== '';

    /** El botón dice qué rango hay puesto. */
    function describe() {
        const { min, max } = range();
        const text = min !== null && max !== null ? t.range.between(min, max)
            : min !== null ? t.range.from(min)
            : max !== null ? t.range.upTo(max) : '';
        button.title = text ? t.range.activeButton(text) : t.range.button;
        button.setAttribute('aria-label', button.title);
        button.classList.toggle('is-active', text !== '');
    }

    function show(open: boolean) {
        panel.hidden = !open;
        button.setAttribute('aria-expanded', String(open));
    }

    function reset() {
        min.value = max.value = '';
        describe();
    }

    button.addEventListener('click', () => {
        show(panel.hidden !== false);
        if (!panel.hidden) min.focus();
    });
    clear.addEventListener('click', () => { reset(); onChange(); min.focus(); });
    panel.addEventListener('keydown', (e) => {
        if (e.key !== 'Escape' && e.key !== 'Enter') return;
        e.preventDefault();
        e.stopPropagation();
        show(false);
        button.focus();
    });
    // Pulsar fuera lo cierra; el rango sigue puesto.
    document.addEventListener('pointerdown', (e) => {
        if (!panel.hidden && !panel.contains(e.target as Node) && !button.contains(e.target as Node)) show(false);
    }, true);
    window.addEventListener('hashchange', () => show(false));

    describe();
    bar.append(button, panel);
    return { range, active, reset };
}
