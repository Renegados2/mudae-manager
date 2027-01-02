/**
 * Decisiones de destino del arrastre, sin DOM (se prueban aisladas).
 *
 * - `cardZone`: en qué parte de una card está el puntero (borde izquierdo, centro, borde derecho).
 * - `containsPoint`: si un punto cae dentro de un rectángulo (cuadrícula, enlaces de la barra lateral).
 * - `resolveDrop`: a partir de los rectángulos de layout de las cards y del puntero, qué hacer:
 *   nada (mantener el hueco), reordenar antes/después de una card, o entrar en una categoría.
 */

export interface Rect {
    left: number;
    top: number;
    width: number;
    height: number;
}

export type ItemType = "character" | "group";

export interface SlotCard {
    id: number;
    type: ItemType;
    rect: Rect;
}

export type Zone = "before" | "into" | "after";

export type DropDecision =
    | { kind: "none" }
    | { kind: "reorder"; targetId: number; after: boolean }
    | { kind: "into"; targetId: number };

/** Fracción central de la card que cuenta como "entrar en la categoría" (el resto, los bordes, reordena). */
const INTO_FRACTION = 0.4;
/** Zona muerta alrededor de la mitad de la card, en fracción de su ancho (histéresis). */
const DEAD_ZONE_FRACTION = 0.08;
/** Tolerancia en px para considerar que dos cards están en la misma fila. */
const ROW_TOLERANCE = 4;

/**
 * Zona horizontal de la card bajo `x`: el 40 % central (límites incluidos) es "into"; a la izquierda "before" y a la
 * derecha "after". Fuera de la card, el lado más cercano.
 */
export function cardZone(rect: Rect, x: number): Zone {
    const side = (1 - INTO_FRACTION) / 2;
    const start = rect.left + rect.width * side;
    const end = rect.left + rect.width * (1 - side);
    if (x < start) return "before";
    if (x > end) return "after";
    return "into";
}

/** ¿Está el punto dentro del rectángulo (bordes incluidos)? */
export function containsPoint(r: { left: number; top: number; right: number; bottom: number }, x: number, y: number): boolean {
    return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
}

/** Cards agrupadas en filas por su `top`, en orden visual (de arriba abajo, de izquierda a derecha). */
function rowsOf(cards: SlotCard[]): SlotCard[][] {
    const sorted = [...cards].sort((a, b) => a.rect.top - b.rect.top || a.rect.left - b.rect.left);
    const rows: SlotCard[][] = [];
    for (const card of sorted) {
        const row = rows[rows.length - 1];
        if (row && Math.abs(row[0].rect.top - card.rect.top) <= ROW_TOLERANCE) row.push(card);
        else rows.push([card]);
    }
    return rows;
}

/**
 * Qué hacer con el puntero en (`x`, `y`).
 * - La fila se elige por la `y` real del puntero, y dentro de ella la card por la `x`: así el final de una fila y el
 *   principio de la siguiente nunca se confunden. A la derecha de la última card de una fila es "después de esa card".
 * - Sobre el hueco (la propia card arrastrada), en un hueco entre cards o entre filas: "none" (el destino no cambia).
 * - Histéresis: con el hueco en la misma fila, cerca de la mitad de la card (± `DEAD_ZONE_FRACTION`) tampoco cambia; hay que
 *   pasar claramente de la mitad. Si el hueco está en otra fila, ahí toma el sitio de la card: así vale arrastrar recto.
 * - Si lo arrastrado puede entrar en la card (personaje sobre categoría), el 40 % central es "into" y los bordes reordenan.
 *
 * `cards` son las cards candidatas (visibles, no ocultas por la búsqueda) con su rectángulo de layout, incluida la
 * arrastrada (que es el hueco).
 */
export function resolveDrop(
    cards: SlotCard[],
    x: number,
    y: number,
    draggedId: number,
    draggedType: ItemType,
    vertical = false
): DropDecision {
    // En la lista, antes y después es arriba y abajo: con los ejes cambiados, la columna es una sola fila.
    if (vertical) {
        const flip = ({ left, top, width, height }: Rect): Rect => ({ left: top, top: left, width: height, height: width });
        return resolveDrop(cards.map(c => ({ ...c, rect: flip(c.rect) })), y, x, draggedId, draggedType);
    }
    const none: DropDecision = { kind: "none" };

    const row = rowsOf(cards).find(r => y >= r[0].rect.top && y <= r[0].rect.top + Math.max(...r.map(c => c.rect.height)));
    if (!row) return none;

    const first = row[0];
    const last = row[row.length - 1];
    let target = row.find(c => x >= c.rect.left && x <= c.rect.left + c.rect.width);
    let forced: boolean | null = null; // fuera de las cards de la fila: lado fijo
    if (!target) {
        if (x > last.rect.left + last.rect.width) { target = last; forced = true; }
        else if (x < first.rect.left) { target = first; forced = false; }
        else return none; // hueco entre dos cards de la misma fila
    }
    if (target.id === draggedId) return none;

    if (forced !== null) return { kind: "reorder", targetId: target.id, after: forced };

    // Solo un personaje entra en una categoría; una categoría nunca entra en otra.
    if (draggedType === "character" && target.type === "group") {
        const zone = cardZone(target.rect, x);
        if (zone === "into") return { kind: "into", targetId: target.id };
        return { kind: "reorder", targetId: target.id, after: zone === "after" };
    }

    const mid = target.rect.left + target.rect.width / 2;
    const dead = target.rect.width * DEAD_ZONE_FRACTION;
    if (x < mid - dead) return { kind: "reorder", targetId: target.id, after: false };
    if (x > mid + dead) return { kind: "reorder", targetId: target.id, after: true };

    const hole = cards.find(c => c.id === draggedId);
    if (!hole || row.includes(hole)) return none;
    // Bajando, los de en medio se corren hacia atrás: para quedar en el sitio de la card hay que ir detrás de ella.
    return { kind: "reorder", targetId: target.id, after: hole.rect.top < target.rect.top };
}
