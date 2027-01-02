# Mudae Manager

App 100% frontend (TypeScript, sin backend ni dependencias de runtime) para gestionar personajes del bot de Discord Mudae. Los datos viven en IndexedDB del navegador. El usuario habla español: responde en español; el código y los identificadores van en inglés, los comentarios en español.

## Comandos

```bash
npm run dev         # http://localhost:3000, puerto fijo (IndexedDB es por origen)
npm run typecheck   # tipos y código muerto
npm run build       # tipos y compilación a dist/
npm test            # Vitest; lo ejecuta GitHub, no se corre en local
```

**Tests: pocos y en el repositorio.** Solo para lógica que falla en silencio o corrompe datos (orden y posiciones, mover entre categorías, decisiones de destino). Van en `tests/<tarea>/`, con `tests/_shared/` para helpers (`setup.mjs` monta jsdom, fake-indexeddb y un `requestAnimationFrame` manual). No testear estilos, animaciones ni lo que jsdom no puede comprobar. **No ejecutarlos en local**: los pasa GitHub con cada subida; en local solo se comprueba que la app arranca y compila.

## Arquitectura

Todo el código está en `src/`. El plan por fases y las reglas entre capas: https://claude.ai/artifact/6YCkkbC7ZooksMcLadKuVo

- `pages/dashboard.ts`: dashboard. Router por hash: `#collection-<id>` = colección (vacío = la última abierta), `#collection-<id>/channel-<id>` = categoría. `render()` vuelve a leer los datos, repinta solo las cards que cambian (`renderCards` en `grid/renderer.ts` reutiliza las iguales) y descarta renders obsoletos con un token (esqueletos de carga solo en la primera carga y al cambiar de vista). Cualquier cambio de datos termina en `notifyDataChanged()` (`app/channels.ts`), que provoca el repintado. También atiende soltar un personaje en el centro de una categoría (`mudae:drag-drop` con `intoGroupId`).
- `app/actions.ts`: borrar, mover, crear, importar y deshacer. Botones, teclado, menú y arrastre llaman a estas funciones, que confirman, guardan, avisan y piden el repintado; los componentes no usan `data/`. Deshacer (`restoreRemoved`) recupera solo lo borrado sobre la colección tal como esté; todo movimiento también se puede deshacer (`restoreMoved`).
- `components/filteredList`: en la página de importar, constructor del comando `$mm…` (`domain/mmCommand.ts`) y «Sort into a category…», que mueve a una categoría los personajes de la lista pegada que ya se tienen, sin importarla.
- `pages/import.ts`: página de importar (máquina de estados idle/loading/success/error y redirección). Si la lista actualiza a alguien, falta alguien o hay líneas sin reconocer, enseña `components/importReview` antes de guardar; al cambiar de colección la revisión se cierra.
- `i18n/en.ts`: todos los textos visibles; el código usa `t` (`i18n/index.ts`) y los HTML, `{{clave}}` de `en.html`, que `vite.config.ts` rellena al compilar. No escribir textos sueltos en los componentes.
- Portada para visitantes: el texto está fijo en `index.html` (`.intro`) y `app/intro.ts` (`showIntro`) decide si se ve: solo con una única colección y vacía; un script en el `<head>` evita que quien ya tiene colección la vea al cargar. «Try with an example» abre `/?example` (`lib/exampleMode.ts`): personajes inventados (`app/example.ts`) en una base de datos aparte, sin copia de seguridad. Las guías son `guides/*.html`, sin JavaScript. Sus textos van en `i18n/enPages.ts`, que solo se usa al compilar.
- `components/sidebar/sidebar.ts`: barra lateral de todas las páginas, insertada al compilar con `{{sidebar}}`. En pantallas estrechas (hasta 900 px) ella y la columna de colecciones son un menú que se abre con `{{menu}}` (o `{{topbar}}`, en las páginas sin cabecera): es un popover del navegador (`#side-menu`), que funciona sin JavaScript también en las guías; `sidebar/sideMenu.ts` solo lo cierra al elegir adónde ir. `styles/layout.css` lleva los estilos comunes. Los enlaces internos van a `/` e `/import`, sin `.html`.
- SEO: descripción y etiqueta canónica en cada HTML (de ahí saca `vite.config.ts` las etiquetas Open Graph; imagen en `public/assets/og.png`; el logo es `public/assets/logo.svg`, y `favicon.ico` lleva una versión simplificada), `404.html`, `public/robots.txt` y `public/sitemap.xml` (una página nueva se añade ahí y en `vite.config.ts`; si cambia el texto de una, actualiza su `lastmod`). `public/_headers` (Cloudflare) quita `pages.dev` de los buscadores y deja en caché `/static/`, donde van los archivos con hash.
- Instalar y sin conexión: `public/manifest.webmanifest` (iconos en `public/assets/icon-*.png`) y `sw.js`, que `vite.config.ts` genera al compilar con el texto de `lib/serviceWorker.ts` (no existe en `npm run dev`; se prueba con `npm run build` y `npm run preview`). Las páginas van primero a la red y lo guardado solo se usa sin conexión. Las imágenes de los personajes no se guardan. Un archivo de `public/` que haga falta sin conexión se añade a `OFFLINE_PUBLIC`.
- `data/`: única carpeta que usa IndexedDB. `db.ts`: conexión y versiones (la 2 añade la tabla `Collections` y `collectionId` en cada item; lo que había pasa a «My collection»; la 3, la tabla `ImportHistory`). `collectionStore.ts`: `getAll`, `update(colección, cambio)` (lee, aplica una función de `domain/operations.ts` y escribe solo los items que cambian, en una transacción), colecciones (`saveCollection`, `deleteCollection`, `restoreCollection`) y copia (`readAll`, `replaceAll`, que asigna ids nuevos). El historial solo se lee con `getHistory`, al copiar y al borrar o recuperar una colección, nunca al cargar. `DashboardItem = Character | Group`; los personajes de una categoría viven dentro de `group.characters[]`, no como items de primer nivel.
- `domain/operations.ts`: mover, agrupar, borrar y añadir, como funciones puras. Los items que no cambian deben devolverse tal cual (mismo objeto): así el almacén sabe que no hay que escribirlos.
- Colección abierta: `app/collections.ts` (`openCollection`, `openItems`, `changeItems`). La decide la URL; si no lo dice, la última de la pestaña (sessionStorage) o del navegador (localStorage). `followOutsideChanges` repinta cuando cambia algo en otra pestaña o se vuelve a la página con Atrás.
- `components/`: cada componente tiene su `.ts` y su `.css` (importado desde el `.ts`): `characterCard`, `groupCard` (portada en mosaico), `sidebarChannels` (categorías como `# canal`, con contador; destino de soltar personajes), `searchBar` (filtra las cards a la vista, tecla `/`; dentro van `kakeraFilter`, rango de kakera que usa `data-kakera` de cada card, y `layoutToggle`, lista compacta con `data-layout="list"`, que se recuerda en localStorage y en la que el arrastre decide por la altura), `statistics` (botón lateral: totales, media, top 10 y valor por categoría de la colección abierta; la evolución en el tiempo no va aquí), `quickFinder` (`Ctrl+K` o el botón de la cabecera: salta a una categoría o personaje de cualquier colección), `sortCommandDialog`, `categoryPicker` (también el selector filtrable `openPicker`, que usa `quickFinder`), `shortcutsHelp`, `cardMenu` (menú `⋯` / tecla `.`: Move to top, Move to position…, Move to bottom, Move to category…, Rename… en una categoría, Copy to collection…, Delete; con el dedo es la única forma de borrar una sola card), `autoSort` (botón «Sort by…»), `collectionRail` (columna de colecciones; solo en las páginas con `{{rail}}`), `collectionDialog` (crear, editar y borrar colección), `renameDialog` (renombrar categoría, desde el menú de su card o el lápiz junto al título al abrirla), `moveDialogs` (puesto de una selección y llenar una categoría por kakera), `importReview` (revisión antes de guardar una importación), `backupDialog` (copia de seguridad), `kakeraHistory` (historial de kakera: total en el tiempo y quién sube o baja), `dialog` (diálogo y botones comunes), `toast` (aviso breve, con acción opcional como Deshacer, también con `Ctrl+Z` mientras se ve; el resumen de importar, con su Deshacer, llega por sessionStorage: `showQueuedNotice`).
- `grid/` (arrastre, teclado y pintado), `domain/` (`stats`, `sortCommand`, `search`, `quickFind`, `parser`, `importDiff`, `history`, `operations`, `backup`), `app/` (`actions`, `collections`, `channels`, `jump`: abre el sitio elegido en el buscador y el dashboard señala la card) y `lib/` (`announce`, `keys`, `imageFallback`: silueta si una imagen no carga):
  - `dragSort.ts`: arrastre con pointer events (no HTML5 drag & drop): ratón a partir de 6 px, táctil con pulsación larga (350 ms). Fantasma clonado (`position: fixed`, transform) y la card original como hueco, que se mueve en vivo con animación FLIP (solo las cards cerca del viewport, vía IntersectionObserver). Zona central de las categorías (meter un personaje dentro), auto-scroll y eventos `mudae:drag-move` / `mudae:drag-drop` (cancelable: quien lo atiende hace `preventDefault`) / `mudae:drag-end` que usa la barra lateral. También el modo «agarrar» con teclado; ambos comparten `persist` y una cola de guardado serializada con rollback.
  - `dropZone.ts`: decisiones de destino puras (borde/centro al 40 %, histéresis, finales de fila por la posición real del puntero).
  - `flip.ts`: animación FLIP de un cambio de orden (propiedad `translate`; nada con `prefers-reduced-motion`).
  - `autoScroll.ts`: velocidad pura `scrollSpeed` y bucle con `requestAnimationFrame`; mide qué contenedor hace scroll (hoy, la ventana).
  - `gridKeyboard.ts`: navegación con flechas (roving tabindex), `M`, `Supr`, `Esc`.
  - `selection.ts`: modo «Seleccionar» (`S`), con la barra de mover y borrar. Atiende teclas y pulsaciones en captura desde el documento, así que mientras dura no llegan al arrastre, al menú ni a `gridKeyboard.ts`.
  - `gridCards.ts`: selectores, geometría de filas, `scrollOffset` y `prefersReducedMotion` compartidos.
  - `stats.ts`: totales de personajes y kakera (subtítulo, tarjeta de categoría, barra lateral).
  - `announce.ts`: región `aria-live`.
  - `sortCommand.ts`: genera el comando `$sm`.
  - `search.ts`: coincidencia por «contiene las letras», sin tildes ni mayúsculas.

## Reglas del dominio

- **`$sm`**: separador `$` sin espacios, máximo 2000 caracteres por comando, un nombre nunca se parte entre comandos, y se envía primero el bloque de posiciones altas (el comando que lleva el nº 1 va el último). Las categorías se expanden en su sitio usando su propio orden. Constantes en `domain/sortCommand.ts`.
- **Solo los cambios**: `buildChangeCommands` compara con el último orden conocido de Discord (`discordOrder` en la colección: lo que se importó entero o se marcó como enviado) y mueve lo mínimo con `$smpos`, o `$sm` para el principio. Copiar no es enviar: si se copia y no se marca, la próxima vez el diálogo lo pregunta. Ante la duda, el orden completo. No va en la copia de seguridad ni sube la versión de IndexedDB.
- **Colecciones**: una por servidor de Discord, independientes; siempre queda al menos una. La copia de seguridad las guarda todas, y restaurar las sustituye.
- **Importar**: el nombre nunca se corta; sin kakera se guarda con 0, y las líneas que no se entienden se enseñan. Volver a importar añade los nuevos y actualiza kakera e imagen sin mover a nadie; un 0 no borra un kakera conocido, y los ausentes solo se borran si el usuario los marca (`domain/importDiff.ts`). Miles con punto o con coma.
- **Historial de kakera**: cada importación que cambia algo apunta los totales y solo los kakeras que cambian (`domain/history.ts`), en la misma transacción. De 0 a un valor no cuenta como subida. Deshacer los borrados de una importación corrige su registro.
- **Copia de seguridad**: `domain/backup.ts` valida el archivo entero antes de tocar datos. Si cambia el formato, sube `VERSION`.
- **Copiar a otra colección** (menú de la card o modo Seleccionar): no duplica por nombre ni cambia kakera o imagen de los que ya están. Al copiar desde una categoría (o la categoría entera) entran en la del mismo nombre; los sueltos del destino se meten en ella y los que están en otra no se mueven. Se deshace con `restoreCopied`.
- **Borrar una categoría borra sus personajes**. Todo borrado se puede deshacer; solo piden confirmación las categorías y colecciones con personajes, y borrar varios a la vez.
- **Búsqueda**: el texto buscado debe estar contenido en el nombre; una categoría también aparece por los nombres de sus personajes.
- **Teclado**: `Espacio` agarra una tarjeta, `Enter` abre una categoría, `.` (o la tecla de menú) abre el menú de la card. No usar `Alt`+flechas (chocan con Atrás/Adelante del navegador).
- **Móvil**: todo se puede hacer sin arrastrar. Lo que se pulsa con el dedo mide unos 44 px; esos estilos van en `@media (hover: none), (pointer: coarse)`, porque algunos Samsung con lápiz dicen tener hover.
- **Orden automático**: se aplica una vez a la vista abierta; por defecto los personajes se reparten los puestos que ya ocupaban y las categorías no se mueven; `SortOptions` permite ordenarlas también. Se puede deshacer (`restoreOrder`).
- **Posiciones**: de primer nivel, consecutivas desde 1. El menú de mover cuenta la posición en la colección completa aunque la búsqueda esté filtrando.

## Convenciones y trampas

- **Saltos de línea**: casi todos los `.ts` y los HTML están en CRLF; `tests/` en LF; los CSS varían. Conserva los de cada archivo al editar (no normalices).
- **`dist/` y git**: `dist/` no se sube; Cloudflare compila al publicar.
- `src/env.ts` tiene `debug = false` y lo necesario por si alguien reclama una imagen: `characterImages` (en `false`, dibujos en lugar de imágenes; se prueba con `/?no-images`), `removedImages` (imágenes sueltas o dominios retirados) y `contactEmail`. Toda imagen de personaje se pone con `setCharacterImage` (`lib/characterImage.ts`), nunca con `img.src`: pide las de `mudae.net` directamente (con permiso de Mudae, 2026-12-28) y usa el proxy si fallan. Los enlaces se siguen guardando con el proxy; se cambian al pintar.
- **Código publicado**: `protectBuild` (`vite.config.ts`) ofusca al compilar `parser`, `importDiff`, `operations` y `sortCommand`, quita los comentarios de los scripts del HTML y pone el aviso de derechos. El repositorio, `npm run dev` y los tests usan el código legible. Si uno de esos archivos cambia de nombre, actualiza `PROTECTED`. `javascript-obfuscator` va con versión exacta: al subirla, prueba en la web compilada importar, ordenar y el `$sm`.
- Texto del usuario/personaje: se pinta con `textContent`, nunca con `innerHTML`, para evitar inyección.
- Módulos: ES modules con extensión `.js` en los imports de los `.ts`.
- Mantén los cambios mínimos: el usuario prefiere tocar el menor número de archivos posible.

## Cómo verificar

- `npm run build` siempre.
- Con tests solo lo de arriba (posiciones, mover entre categorías, decisiones de destino, parada del auto-scroll). A mano en el navegador todo lo visual: animaciones FLIP, fantasma, resaltados, foco real, suavidad con cientos de cards.
- El táctil se probó el 2026-12-27 en un Galaxy S22 Ultra con Chrome (arrastre, scroll, teclado, buscador, selección), con gestos simulados por USB. En un iPhone no se ha probado nunca: dilo siempre que sea relevante.
