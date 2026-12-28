<div align="center">

# 🎴 Mudae Manager

**Tu colección de Mudae, ordenada, buscable y lista para el `$sm`.**

![TypeScript strict](https://img.shields.io/badge/TypeScript-strict-3178c6?logo=typescript&logoColor=white)
![Almacenamiento](https://img.shields.io/badge/datos-IndexedDB-5865f2)
![100% frontend](https://img.shields.io/badge/100%25-frontend-23a559)
![Sin dependencias](https://img.shields.io/badge/dependencias%20de%20la%20app-0-f0b232)

</div>

Gestor local de personajes de Mudae: importa el resultado de `$mmiks`, guárdalo en tu navegador y organízalo con tarjetas, categorías tipo canal de Discord, búsqueda y un generador del comando `$sm`.

> [!NOTE]
> Aplicación 100% frontend, sin backend ni dependencias de la app. Los datos viven en el IndexedDB de tu navegador.

## ✨ Qué puedes hacer

- 📥 **Importar** la lista de `$mmiks` con una animación de progreso y redirección automática al dashboard.
- 🗄️ **Tener varias colecciones**, una por servidor de Discord, y cambiar de una a otra en la columna de iconos.
- 💾 **Guardar una copia de seguridad** en un archivo y restaurarla en otro navegador.
- 🃏 **Ver** tus personajes en tarjetas con su imagen y su kakera.
- ↕️ **Ordenar** arrastrando las tarjetas con el ratón o con el dedo (las demás se apartan en vivo para enseñarte dónde caerá), o con el menú `⋯` de cada tarjeta (arriba, a una posición, abajo).
- 🗂️ **Agrupar** en categorías que se comportan como canales de Discord (`# nombre`), con portada en mosaico.
- ✅ **Seleccionar varios** personajes para moverlos o borrarlos de una vez.
- 🔢 **Ordenar automáticamente** por kakera o por nombre, y deshacerlo si no convence.
- 🔎 **Saltar** a cualquier personaje o categoría con `Ctrl+K`, y **filtrar** las tarjetas en vivo con `/`.
- ⌨️ **Usarlo todo con el teclado**: moverte entre tarjetas, reordenar, mover personajes a una categoría y borrar (pulsa `?` para ver la chuleta).
- 🧮 **Generar el comando `$sm`** con tu orden, ya troceado en mensajes de como máximo 2000 caracteres.

```mermaid
flowchart LR
    D["Discord · $mmiks"] -->|copiar y pegar| I["Importar"]
    I -->|parser| DB[("IndexedDB · MudaeManager")]
    DB --> H["Dashboard · tarjetas, categorías, búsqueda"]
    H -->|tu orden| S["Sort command · $sm ..."]
    S -->|pegar en Discord| D
```

## 🚀 Inicio rápido

Desde la raíz del proyecto:

```powershell
npm install    # la primera vez
npm run dev
```

Abre `http://localhost:3000`:

| Página | URL | Descripción |
| --- | --- | --- |
| Dashboard | `/` o `/index.html` | Tarjetas, categorías, búsqueda y *Sort command* |
| Importar | `/import.html` | Pegar el resultado de `$mmiks` |
| Guías | `/guides/export-mudae-list` y `/guides/sort-mudae-harem` | Exportar con `$mmiks` y ordenar con `$sm` (en inglés) |

Con la colección vacía, la portada enseña una presentación de la app.

> [!IMPORTANT]
> Hay que usar el servidor: la app usa módulos ES y `file://` no los carga.

## 📥 Importar tus personajes

> [!TIP]
> **Antes de copiar la lista**, desactiva en Discord **Ajustes › Apariencia › Mostrar inserciones y vistas previas de enlaces** (*Settings › Appearance › Show embeds and link previews*). Así los enlaces se quedan como texto plano y la lista de `$mmiks` es fácil de seleccionar y copiar. Vuelve a activarlo al terminar: en algunas versiones, con el ajuste apagado Discord también oculta los embeds que envían los bots.
>
> La opción cambia de sitio según la versión de Discord: búscala en *Apariencia*, *Chat* o *Text & Images*.

1. En Discord, ejecuta `$mmiks` y copia el resultado.
2. Entra en `/import.html`.
3. Pega el texto y pulsa **Add characters**.
4. El botón muestra el progreso; al terminar verás un resumen (por ejemplo, *12 new, 3 updated*) y la app te lleva al dashboard, donde el mismo resumen aparece unos segundos en un aviso.

El parser espera líneas con este formato:

```text
Nombre 103 ka - https://...
```

- Los miles pueden ir con punto o con coma (`1.884 ka`, `1,884 ka`). Sin kakera, el personaje se guarda con 0.
- Las líneas que no se reconocen se enseñan antes de guardar; las líneas sueltas «Imgur» se ignoran.
- Con varias colecciones, los personajes se añaden a la que está abierta.

- Al volver a importar, los nuevos se añaden al final y los que ya tienes (también dentro de una categoría) actualizan su kakera e imagen, sin cambiar el orden ni las categorías. Una lista sin kakera no borra el que ya se conoce.
- Antes de guardar se revisan los cambios. Los personajes que ya no salen en la lista aparecen sin marcar, y solo se borran los que marques. El aviso del dashboard permite recuperarlos (*Undo removal*).
- Si no se reconoce ningún personaje, o falla el guardado, el botón se sacude, avisa y **no** redirige ni guarda nada.
- Las imágenes de `mudae.net` se piden directamente, con su permiso; las de otros sitios (como Imgur), o si Mudae no responde, pasan por un proxy (`images.weserv.nl`). La web no guarda ninguna; para retirar una, o apagarlas todas, ver `src/env.ts`.

## 🗄️ Varias colecciones

Cada servidor de Discord tiene su propio harem, así que puedes tener una colección por servidor. No se conecta con Discord.

- **Crear:** `+` en la columna de iconos. Elige nombre y color, o sube una imagen (se guarda reducida).
- **Editar o borrar:** el lápiz junto al nombre, en la barra lateral. Borrar se puede deshacer desde el aviso que aparece; la única colección no se puede borrar.
- Buscar, ordenar, importar y el `$sm` afectan solo a la colección abierta.

## 💾 Copia de seguridad

El botón **Backup** de la barra lateral descarga un archivo con todas tus colecciones y lo restaura en este u otro navegador.

> [!WARNING]
> Restaurar **sustituye** todas las colecciones que haya en el navegador (pide confirmación y no se puede deshacer).

## 🗂️ Categorías (canales)

Las categorías aparecen en la barra lateral como `# nombre`, igual que los canales de Discord. En el móvil, la barra y las colecciones están en el menú `☰`.

- **Crear:** pulsa `+` junto a *Categories*, escribe el nombre y Enter.
- **Meter un personaje:** arrástralo sobre el canal de la barra lateral (su contador sube +1 mientras estás encima) o suéltalo en el centro de la tarjeta de la categoría (se resalta con *Add to #nombre*). Para sacarlo, arrástralo desde el canal sobre *Characters*. También con la tecla `M`.
- **Abrir:** clic en el canal o en su tarjeta del dashboard. Dentro puedes ordenar los personajes igual que en el dashboard.
- **Portada en mosaico:** se forma con los primeros personajes de la categoría, en su orden.

| Personajes | Portada |
| :---: | --- |
| 1 | El personaje a tarjeta completa |
| 2 | Dos mitades, lado a lado |
| 3 | Dos arriba y el tercero debajo, a todo el ancho |
| 4 o más | Cuadrícula 2×2 con los cuatro primeros |

> [!WARNING]
> Borrar una categoría **borra también los personajes que contiene** (pide confirmación si no está vacía).

Todo borrado, de un personaje, una categoría o una colección, se puede **deshacer** durante unos segundos desde el aviso que aparece (*Undo* o `Ctrl` + `Z`). Vuelve a su sitio sin perder lo que hayas cambiado después.

## ↕️ Ordenar

- **Ratón:** pulsa sobre una tarjeta y muévela (el arrastre empieza a los ~6 px; un clic sin mover sigue abriendo la categoría o pulsando el botón). **Táctil:** mantén pulsada la tarjeta ~350 ms (vibra si el móvil puede) y arrástrala; antes de eso el dedo hace scroll normal.
- Mientras arrastras, la tarjeta deja un **hueco** con borde discontinuo y las demás se apartan con una animación suave: lo que ves es el orden final. Suelta para guardarlo; `Esc` o soltar fuera de la cuadrícula la devuelve a su sitio sin guardar nada.
- Cerca del borde superior o inferior de la ventana la página hace **scroll sola**, más rápido cuanto más cerca.
- Sobre una **categoría**: el 40 % central de su tarjeta mete el personaje dentro (tras un instante, para que pasar por encima no lo active); los bordes reordenan. Una categoría no entra en otra.
- **Sin arrastrar:** el botón `⋯` de la tarjeta (o la tecla `.`) abre *Move to top*, *Move to position…*, *Move to bottom* y, en un personaje, *Move to category…*; también *Delete*. Con el dedo, borrar está solo en este menú. La posición es la de la colección completa aunque la búsqueda esté filtrando.
- **Automático:** *Sort by…* ordena una vez la vista abierta por kakera o por nombre, en ascendente o descendente. Tú eliges si las categorías se quedan en su puesto, se ordenan con los personajes (por su kakera total o su nombre) o van al principio o al final, y si se ordena también dentro de ellas. Sustituye tu orden manual, pero *Undo* lo recupera mientras se ve el aviso.
- Con `prefers-reduced-motion` no hay animaciones: solo el cambio de orden.

## ✅ Seleccionar varios

*Select* (o la tecla `S`) activa el modo selección: pulsa las tarjetas que quieras y usa la barra de abajo para moverlas a una categoría o borrarlas.

- La selección se conserva al buscar: puedes buscar, marcar, buscar otra cosa y seguir marcando. La barra avisa si hay elegidos que la búsqueda oculta.
- *Select all* marca los que se ven. `Mayús` + clic marca todos los que hay entre dos.
- Borrar varios pide confirmación y se puede deshacer. Las categorías no se seleccionan.
- Mientras dura el modo no se arrastra. Se sale con *Done*, con `Esc` o al cambiar de vista.

## 🔎 Búsqueda

**Buscador rápido** (`Ctrl` + `K`, o el botón de la brújula de la cabecera): escribe un nombre y salta a ese personaje o categoría, esté en la colección o categoría que esté. Con ↑ y ↓ eliges y con Enter saltas. Si empiezas por `#` solo salen categorías. Los resultados de la colección abierta van antes que los de las demás.

**Filtro** (`/`): La barra de la cabecera filtra en vivo las tarjetas **por nombre**: lo que escribas debe estar contenido, con las letras seguidas, en el nombre del personaje (`em` encuentra *Rem* y *Emilia*; `rm` no encuentra *Rem*). No distingue mayúsculas ni tildes.

- Una categoría aparece si su nombre, o el de alguno de sus personajes, contiene lo buscado.
- Funciona igual dentro de un canal, y se vacía al cambiar entre el dashboard y un canal.
- Puedes seguir arrastrando tarjetas con un filtro activo: el orden se guarda sobre la lista completa.

## 🧮 Sort command (`$sm`)

El botón **Sort command** de la cabecera genera los comandos para que Mudae ordene tu colección tal como la ves:

```text
$sm Nombre 1 $ Nombre 2 $ Nombre 3 ...
```

- Incluye todos los personajes en el orden del dashboard; cada categoría se expande en su sitio y respeta el orden de la categoría.
- Cada comando tiene como máximo **2000 caracteres** (el límite de un mensaje de Discord) y un nombre nunca se parte entre dos comandos.
- Cuando hace falta más de un comando, **envíalos en el orden en que aparecen**: cada `$sm` coloca sus personajes al principio de la colección, así que primero va el bloque de posiciones más altas y por último el que contiene al nº 1.

```text
$sm Personaje 6 $ Personaje 7 $ Personaje 8 $ Personaje 9 $ Personaje 10
$sm Personaje 1 $ Personaje 2 $ Personaje 3 $ Personaje 4 $ Personaje 5
```

- Un nombre tan largo que no cabe ni solo en un comando se omite y el diálogo avisa.
- El separador (`$`, sin espacios) y el límite están en `src/domain/sortCommand.ts`.

## ⌨️ Atajos

Pulsa `?` en cualquier momento (o el botón *Keyboard shortcuts* de la barra lateral) para ver esta chuleta dentro de la app.

**Globales y búsqueda**

| Atajo | Dónde | Acción |
| --- | --- | --- |
| `Ctrl` + `K` (`⌘` + `K` en Mac) | Dashboard, canales e importar | Abrir (o cerrar) el buscador rápido |
| `/` | Dashboard y canales | Enfocar la barra que filtra las tarjetas |
| `Ctrl` + `Z` | Con un aviso de borrado o de orden a la vista | Deshacerlo |
| `?` | Cualquier página | Abrir la chuleta de atajos |
| `Enter` o `↓` | En la búsqueda | Saltar a la primera tarjeta visible |
| `Esc` | En la búsqueda | Borrar el texto; con la barra vacía, salir del campo |
| `Enter` / `Esc` | Al crear una categoría | Crear / cancelar |
| `Esc` | En los diálogos (*Sort command*, atajos, selector) | Cerrarlos |

**Tarjetas** (la cuadrícula es una sola parada de `Tab`; dentro te mueves con las flechas)

| Atajo | Acción |
| --- | --- |
| `←` `→` `↑` `↓` | Mover el foco entre tarjetas (arriba/abajo respetan las filas según el ancho de pantalla) |
| `Inicio` / `Fin` | Primera / última tarjeta |
| `Enter` | Abrir una categoría |
| `M` | Mover un personaje a una categoría (selector filtrable; dentro de un canal también ofrece volver al dashboard) |
| `.` o la tecla de menú | Menú de mover: arriba, a una posición (número de 1 a N, `Enter` para confirmar), abajo o a una categoría |
| `Supr` / `Retroceso` | Borrar la tarjeta (solo pide confirmación una categoría con personajes) |
| `Esc` | Dentro de un canal, volver al dashboard |

**Seleccionar varios**

| Atajo | Acción |
| --- | --- |
| `S` | Empezar a seleccionar |
| `Espacio` o `Enter` | Marcar o desmarcar el personaje enfocado (con `Mayús`, todos los que hay entre medias) |
| `Ctrl` + `A` | Seleccionar todos los que se ven |
| `M` / `Supr` | Mover / borrar los seleccionados |
| `Esc` | Dejar de seleccionar |

**Reordenar con el teclado** (modo «agarrar»)

| Atajo | Acción |
| --- | --- |
| `Espacio` | Agarrar la tarjeta enfocada |
| `←` `→` `↑` `↓` `Inicio` `Fin` | Moverla |
| `Espacio` o `Enter` | Soltarla (se guarda una sola vez) |
| `Esc` | Cancelar y dejarla donde estaba (salir de la tarjeta también cancela) |

Los cambios (agarrada, posición, resultados de la búsqueda, movimientos) se anuncian a los lectores de pantalla mediante una región `aria-live`. No uso `Alt`+flechas porque chocan con Atrás/Adelante del navegador. Dejar pulsada la tecla de borrar solo borra una tarjeta.

## 💡 Recomendaciones

> [!WARNING]
> **Usa siempre la misma URL.** IndexedDB guarda los datos por origen (dominio + puerto): si abres la app en otro puerto verás la colección vacía. Borrar los datos del sitio en el navegador también la elimina: guarda antes una copia con *Backup*.

> [!TIP]
> En `src/env.ts`, `debug` está en `false`. Ponlo en `true` si quieres ver en la consola los logs de la importación y de la base de datos.

## 🛠️ Desarrollo

`npm run dev` recarga la página al guardar. El puerto es siempre el 3000; si está ocupado, da un error en vez de usar otro.

| Comando | Qué hace |
| --- | --- |
| `npm run typecheck` | Comprueba los tipos |
| `npm test` | Ejecuta los tests |
| `npm run build` | Comprueba los tipos y genera `dist/` |
| `npm run preview` | Sirve `dist/` en local |

### Tests

Hay unos pocos tests, solo para la lógica que falla en silencio o corrompe datos (orden y posiciones, mover entre categorías, decisiones de destino del arrastre, auto-scroll). Usan Vitest, jsdom y fake-indexeddb. GitHub los ejecuta con cada subida.

### Publicar

Cloudflare Pages compila con `npm test && npm run build` y publica `dist/`. Al compilar se ofusca la lógica propia (importar, ordenar y `$sm`); el código del repositorio sigue siendo legible.

## 🧱 Estructura del proyecto

```text
.
├── index.html               # Dashboard
├── import.html              # Página de importación
├── guides/                  # Guías en inglés (HTML sin código)
├── public/                  # Archivos que se copian tal cual (favicon, imagen del kakera)
├── src/
│   ├── pages/               # Puntos de entrada: dashboard.ts e import.ts
│   ├── app/                 # actions (cambios y deshacer), channels (rutas y avisos) y collections (la abierta)
│   ├── domain/              # Tipos, operations, parser, importDiff, backup, sortCommand, search y stats
│   ├── data/                # db (conexión y versiones) y collectionStore
│   ├── grid/                # Arrastre, animación, auto-scroll, teclado y pintado de la cuadrícula
│   ├── components/          # Una carpeta por componente, con su .ts y su .css
│   ├── lib/                 # announce (aria-live), keys y persist
│   ├── styles/              # base.css, layout.css (común), dashboard.css e import.css
│   ├── i18n/                # en.ts: textos de la app; enPages.ts: presentación y guías
│   └── env.ts               # Modo debug
├── tests/                   # Tests (Vitest)
├── .github/workflows/ci.yml # Tests y compilación con cada subida
├── example.json             # Ejemplo de la estructura de datos
├── vite.config.ts
└── tsconfig.json
```

## 🧬 Modelo de datos

La app guarda `DashboardItem`, que puede ser un personaje o un grupo (categoría):

```ts
type DashboardItem = (Character & { type: "character" }) | Group;
```

- `Character`: `id?`, `name`, `kakera`, `imgUrl`, `position?`
- `Group`: `id?`, `name`, `position?`, `type: "group"`, `characters`
- `Collection`: `id?`, `name`, `color`, `image?`, `position?`; cada elemento guarda la suya en `collectionId`

Los `id` y `position` se generan automáticamente al guardar. Los personajes de una categoría viven dentro del grupo (no como elementos sueltos) y su orden es el de la lista `characters`. Hay un ejemplo completo en `example.json`.

## ⚙️ Configuración

En `src/env.ts`:

- `debug`: activa o desactiva los logs de consola (por defecto `false`).

## 🩹 Problemas comunes

<details>
<summary><b>No se ven los personajes o la consola da errores de módulos</b></summary>

Abre la app con `npm run dev` (no abras `index.html` directamente).

</details>

<details>
<summary><b>Cambié el código y no se refleja</b></summary>

Comprueba que `npm run dev` sigue en marcha y recarga la página.

</details>

<details>
<summary><b>Mi colección aparece vacía</b></summary>

Comprueba que abres la misma URL y puerto de siempre (los datos se guardan por origen) y que no se han borrado los datos del sitio. Mira también las DevTools: *Application → IndexedDB → MudaeManager*.

</details>

<details>
<summary><b>Quiero empezar de cero</b></summary>

Borra la base de datos `MudaeManager` desde las DevTools del navegador: *Application → IndexedDB → MudaeManager*.

</details>
