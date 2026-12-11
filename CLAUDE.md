# Mudae Manager

App 100% frontend (TypeScript, sin backend ni dependencias de runtime) para gestionar personajes del bot de Discord Mudae. Los datos viven en IndexedDB del navegador. El usuario habla español: responde en español; el código y los identificadores van en inglés, los comentarios en español.

## Comandos

```bash
npx tsc                       # compila a dist/ (el navegador ejecuta dist/, no los .ts)
npx serve .                   # servidor local; usa siempre la misma URL (IndexedDB es por origen)
npx tsc --noEmit --noUnusedLocals --noUnusedParameters   # comprobación de código muerto
cd tests && npm install       # la primera vez (jsdom, fake-indexeddb, typescript; solo para los tests)
cd tests && npm test          # todos los tests (importan de dist/: compila antes)
cd tests && npm run test:<carpeta>   # drag-engine, live-reorder, drop-targets, auto-scroll, move-position
```

**Después de tocar un `.ts`, recompila**: `dist/` es lo que se sirve.

**Tests: temporales y mínimos.** Solo para lógica que falla en silencio o corrompe datos (orden y posiciones, mover entre categorías, decisiones de destino). Van en `tests/<tarea>/`, con `tests/_shared/` para helpers (`setup.mjs` monta jsdom, fake-indexeddb y un `requestAnimationFrame` manual). No testear estilos, animaciones ni lo que jsdom no puede comprobar. La app no importa nada de `tests/`. Comandos: `cd tests && npm install` (primera vez) `&& npm test` (o `npm run test:<carpeta>`).

## Arquitectura

- `scripts/script.ts`: dashboard. Router por hash: vacío = dashboard global, `#channel-<id>` = categoría. `render()` repinta todo y descarta renders obsoletos con un token (esqueletos de carga solo en la primera carga y al cambiar de vista). Cualquier cambio de datos termina en `notifyDataChanged()` (`utils/channels.ts`), que provoca el repintado. También atiende soltar un personaje en el centro de una categoría (`mudae:drag-drop` con `intoGroupId`) y las acciones del menú `⋯`.
- `scripts/import.ts`: página de importar (máquina de estados idle/loading/success/error y redirección).
- `database/DAO/`: acceso a IndexedDB (`DashboardIDB`). `DashboardItem = Character | Group`; los personajes de una categoría viven dentro de `group.characters[]`, no como items de primer nivel. `changePosition` ya no reescribe toda la colección: en una sola transacción lee por el índice `by_position` y escribe solo el rango entre la posición antigua y la nueva (si encuentra huecos de datos antiguos, renumera todo una vez; `delete` ya sube un puesto a los que van detrás). `changePositionInGroup` reescribe el grupo en una sola escritura. Ambas ajustan la posición a 1..N y no escriben nada si no cambia.
- `components/`: cada componente tiene su `.ts` y su `.css` (se carga con `addStyle`): `characterCard`, `groupCard` (portada en mosaico), `sidebarChannels` (categorías como `# canal`, con contador; destino de soltar personajes), `searchBar`, `sortCommandDialog`, `categoryPicker`, `shortcutsHelp`, `cardMenu` (menú `⋯` / tecla `.`: Move to top, Move to position…, Move to bottom), `toast` (aviso breve; el resumen de importar llega por sessionStorage).
- `utils/`:
  - `dragSort.ts`: arrastre con pointer events (no HTML5 drag & drop): ratón a partir de 6 px, táctil con pulsación larga (350 ms). Fantasma clonado (`position: fixed`, transform) y la card original como hueco, que se mueve en vivo con animación FLIP (solo las cards cerca del viewport, vía IntersectionObserver). Zona central de las categorías (meter un personaje dentro), auto-scroll y eventos `mudae:drag-move` / `mudae:drag-drop` (cancelable: quien lo atiende hace `preventDefault`) / `mudae:drag-end` que usa la barra lateral. También el modo «agarrar» con teclado; ambos comparten `persist` y una cola de guardado serializada con rollback.
  - `dropZone.ts`: decisiones de destino puras (borde/centro al 40 %, histéresis, finales de fila por la posición real del puntero).
  - `flip.ts`: animación FLIP de un cambio de orden (propiedad `translate`; nada con `prefers-reduced-motion`).
  - `autoScroll.ts`: velocidad pura `scrollSpeed` y bucle con `requestAnimationFrame`; mide qué contenedor hace scroll (hoy, la ventana).
  - `gridKeyboard.ts`: navegación con flechas (roving tabindex), `M`, `Supr`, `Esc`.
  - `gridCards.ts`: selectores, geometría de filas, `scrollOffset` y `prefersReducedMotion` compartidos.
  - `stats.ts`: totales de personajes y kakera (subtítulo, tarjeta de categoría, barra lateral).
  - `announce.ts`: región `aria-live`.
  - `moveCharacter.ts`: mover entre dashboard y categorías (lo usan la barra lateral y la tecla `M`).
  - `sortCommand.ts`: genera el comando `$sm`.
  - `search.ts`: coincidencia por «contiene las letras», sin tildes ni mayúsculas.

## Reglas del dominio

- **`$sm`**: separador `" $ "`, máximo 2000 caracteres por comando, un nombre nunca se parte entre comandos, y se envía primero el bloque de posiciones altas (el comando que lleva el nº 1 va el último). Las categorías se expanden en su sitio usando su propio orden. Constantes en `utils/sortCommand.ts`.
- **Borrar una categoría borra sus personajes** (con confirmación).
- **Búsqueda**: el texto buscado debe estar contenido en el nombre; una categoría también aparece por los nombres de sus personajes.
- **Teclado**: `Espacio` agarra una tarjeta, `Enter` abre una categoría, `.` (o la tecla de menú) abre el menú de mover. No usar `Alt`+flechas (chocan con Atrás/Adelante del navegador).
- **Posiciones**: de primer nivel, consecutivas desde 1. El menú de mover cuenta la posición en la colección completa aunque la búsqueda esté filtrando.

## Convenciones y trampas

- **Saltos de línea**: los `.ts` e `index.html` están en CRLF; `README.md`, `CLAUDE.md` y `tests/` en LF; los CSS varían (`index.css` y `groupCard.css` CRLF; `base.css`, `import.css` y `characterCard.css` mezclan; el resto LF). Conserva los de cada archivo al editar (no normalices).
- **`dist/` y git**: `.gitignore` ignora `dist` y ningún archivo de `dist/` está rastreado: el despliegue tiene que compilar. No lo cambies sin preguntar. El `.gitignore` raíz también ignora `tests/` entero (los tests son temporales y no se suben).
- `env.ts` tiene `debug = false`.
- Texto del usuario/personaje: se pinta con `textContent`, nunca con `innerHTML`, para evitar inyección (`CharacterCard` es la excepción heredada: no interpolar ahí datos nuevos sin escapar).
- Módulos: ES modules con extensión `.js` en los imports de los `.ts`.
- Mantén los cambios mínimos: el usuario prefiere tocar el menor número de archivos posible.

## Cómo verificar

- `npx tsc --noEmit --noUnusedLocals --noUnusedParameters` siempre.
- Con tests solo lo de arriba (posiciones, mover entre categorías, decisiones de destino, parada del auto-scroll). A mano en el navegador todo lo visual: animaciones FLIP, fantasma, resaltados, foco real, suavidad con cientos de cards.
- El táctil (pulsación larga, scroll antes de agarrar) no se ha probado nunca en un dispositivo real: dilo siempre que sea relevante.

## Pendiente conocido

- `Ctrl+K` sigue siendo un filtro de la cuadrícula; no se decidió si pasa a ser un selector rápido tipo Discord.
- `guide.md` son notas obsoletas (se propuso borrarlo).
