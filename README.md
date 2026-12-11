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
- 🃏 **Ver** tus personajes en tarjetas con su imagen y su kakera.
- ↕️ **Ordenar** arrastrando las tarjetas con el ratón o con el dedo (las demás se apartan en vivo para enseñarte dónde caerá), o con el menú `⋯` de cada tarjeta (arriba, a una posición, abajo).
- 🗂️ **Agrupar** en categorías que se comportan como canales de Discord (`# nombre`), con portada en mosaico.
- 🔎 **Buscar** en vivo con `Ctrl+K` o `/`.
- ⌨️ **Usarlo todo con el teclado**: moverte entre tarjetas, reordenar, mover personajes a una categoría y borrar (pulsa `?` para ver la chuleta).
- 🧮 **Generar el comando `$sm`** con tu orden, ya troceado en mensajes de como máximo 2000 caracteres.

```mermaid
flowchart LR
    D["Discord · $mmiks"] -->|copiar y pegar| I["Importar"]
    I -->|parser + saveBulk| DB[("IndexedDB · MudaeManager")]
    DB --> H["Dashboard · tarjetas, categorías, búsqueda"]
    H -->|tu orden| S["Sort command · $sm ..."]
    S -->|pegar en Discord| D
```

## 🚀 Inicio rápido

Desde la raíz del proyecto:

```powershell
# 1. Compilar TypeScript a dist/
npx -y -p typescript tsc

# 2. Levantar un servidor local
npx -y serve .
```

Abre la URL que muestre el servidor (normalmente `http://localhost:3000`):

| Página | URL | Descripción |
| --- | --- | --- |
| Dashboard | `/` o `/index.html` | Tarjetas, categorías, búsqueda y *Sort command* |
| Importar | `/import.html` | Pegar el resultado de `$mmiks` |

> [!IMPORTANT]
> Hay que usar un servidor local: la app usa módulos ES y `file://` no los carga. Además, `dist/` es lo que ejecuta el navegador, así que compila antes de abrir la app.

## 📥 Importar tus personajes

> [!TIP]
> **Antes de copiar la lista**, desactiva en Discord **Ajustes › Apariencia › Mostrar inserciones y vistas previas de enlaces** (*Settings › Appearance › Show embeds and link previews*). Así los enlaces se quedan como texto plano y la lista de `$mmiks` es fácil de seleccionar y copiar. Vuelve a activarlo al terminar: en algunas versiones, con el ajuste apagado Discord también oculta los embeds que envían los bots.
>
> La opción cambia de sitio según la versión de Discord: búscala en *Apariencia*, *Chat* o *Text & Images*.

1. En Discord, ejecuta `$mmiks` y copia el resultado.
2. Entra en `/import.html`.
3. Pega el texto y pulsa **Add characters**.
4. El botón muestra el progreso; al terminar verás un resumen (por ejemplo, *12 new, 3 already in your collection*) y la app te lleva al dashboard, donde el mismo resumen aparece unos segundos en un aviso.

El parser espera líneas con este formato:

```text
Nombre 103 ka - https://...
```

- Reimportar es seguro: los personajes que ya tienes (también los que están dentro de una categoría) se omiten, no se duplican.
- Si no se reconoce ningún personaje, o falla el guardado, el botón se sacude, avisa y **no** redirige ni guarda nada.
- Las imágenes pasan por un proxy (`images.weserv.nl`) para evitar problemas de CORS.

## 🗂️ Categorías (canales)

Las categorías aparecen en la barra lateral como `# nombre`, igual que los canales de Discord.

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
> Borrar una categoría **borra también los personajes que contiene** (pide confirmación).

## ↕️ Ordenar

- **Ratón:** pulsa sobre una tarjeta y muévela (el arrastre empieza a los ~6 px; un clic sin mover sigue abriendo la categoría o pulsando el botón). **Táctil:** mantén pulsada la tarjeta ~350 ms (vibra si el móvil puede) y arrástrala; antes de eso el dedo hace scroll normal.
- Mientras arrastras, la tarjeta deja un **hueco** con borde discontinuo y las demás se apartan con una animación suave: lo que ves es el orden final. Suelta para guardarlo; `Esc` o soltar fuera de la cuadrícula la devuelve a su sitio sin guardar nada.
- Cerca del borde superior o inferior de la ventana la página hace **scroll sola**, más rápido cuanto más cerca.
- Sobre una **categoría**: el 40 % central de su tarjeta mete el personaje dentro (tras un instante, para que pasar por encima no lo active); los bordes reordenan. Una categoría no entra en otra.
- **Sin arrastrar:** el botón `⋯` de la tarjeta (o la tecla `.`) abre *Move to top*, *Move to position…* y *Move to bottom*. La posición es la de la colección completa aunque la búsqueda esté filtrando.
- Con `prefers-reduced-motion` no hay animaciones: solo el cambio de orden.

## 🔎 Búsqueda

La barra de la cabecera filtra en vivo las tarjetas **por nombre**: lo que escribas debe estar contenido, con las letras seguidas, en el nombre del personaje (`em` encuentra *Rem* y *Emilia*; `rm` no encuentra *Rem*). No distingue mayúsculas ni tildes.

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
- El separador (`" $ "`) y el límite están en `utils/sortCommand.ts`.

## ⌨️ Atajos

Pulsa `?` en cualquier momento (o el botón *Keyboard shortcuts* de la barra lateral) para ver esta chuleta dentro de la app.

**Globales y búsqueda**

| Atajo | Dónde | Acción |
| --- | --- | --- |
| `Ctrl` + `K` (`⌘` + `K` en Mac) o `/` | Dashboard y canales | Enfocar la búsqueda |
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
| `.` o la tecla de menú | Menú de mover: arriba, a una posición (número de 1 a N, `Enter` para confirmar) o abajo |
| `Supr` / `Retroceso` | Borrar la tarjeta, con confirmación |
| `Esc` | Dentro de un canal, volver al dashboard |

**Reordenar con el teclado** (modo «agarrar»)

| Atajo | Acción |
| --- | --- |
| `Espacio` | Agarrar la tarjeta enfocada |
| `←` `→` `↑` `↓` `Inicio` `Fin` | Moverla |
| `Espacio` o `Enter` | Soltarla (se guarda una sola vez) |
| `Esc` | Cancelar y dejarla donde estaba (salir de la tarjeta también cancela) |

Los cambios (agarrada, posición, resultados de la búsqueda, movimientos) se anuncian a los lectores de pantalla mediante una región `aria-live`. No uso `Alt`+flechas porque chocan con Atrás/Adelante del navegador. El borrado con teclado pide confirmación para no perder personajes por un toque accidental.

## 💡 Recomendaciones

> [!WARNING]
> **Usa siempre la misma URL.** IndexedDB guarda los datos por origen (dominio + puerto): si abres la app en otro puerto, por ejemplo porque `serve` usa otro cuando el 3000 está ocupado, verás la colección vacía. Borrar los datos del sitio en el navegador también la elimina, y de momento no hay exportación de copias de seguridad.

> [!TIP]
> En `env.ts`, `debug` está en `false`. Ponlo en `true` si quieres ver en la consola los logs de la importación y de la base de datos.

## 🛠️ Desarrollo

Para recompilar automáticamente al guardar:

```powershell
npx -y -p typescript tsc --watch
```

En otra terminal, mantén el servidor levantado con `npx -y serve .`. Si tienes TypeScript instalado globalmente, puedes usar `tsc` y `tsc --watch` directamente.

Comprobar tipos sin generar archivos (añade `--noUnusedLocals` para detectar variables sin uso):

```powershell
npx -y -p typescript tsc --noEmit
```

### Tests (temporales)

Hay unos pocos tests, solo para la lógica que falla en silencio o corrompe datos (orden y posiciones, mover entre categorías, decisiones de destino del arrastre, auto-scroll). Usan jsdom y fake-indexeddb, importan desde `dist/` (compila antes) y viven aparte en `tests/`: la app no depende de ellos.

```powershell
npx tsc
cd tests
npm install          # la primera vez
npm test             # todos
npm run test:move-position   # o una carpeta: drag-engine, live-reorder, drop-targets, auto-scroll, move-position
```

## 🧱 Estructura del proyecto

```text
.
├── components/
│   ├── characterCard/       # Tarjeta de personaje
│   ├── groupCard/           # Tarjeta de categoría (portada en mosaico)
│   ├── cardMenu/            # Menú ⋯ de la tarjeta: mover arriba, a una posición, abajo (tecla .)
│   ├── toast/               # Aviso breve (resumen de la importación)
│   ├── sidebarChannels/     # Categorías como canales en la barra lateral
│   ├── searchBar/           # Barra de búsqueda (Ctrl+K o /)
│   ├── categoryPicker/      # Selector filtrable de categoría (tecla M)
│   ├── shortcutsHelp/       # Chuleta de atajos (tecla ?)
│   └── sortCommandDialog/   # Botón y diálogo de Sort command
├── database/                # Conexión, esquema y DAO de IndexedDB
├── models/                  # Tipos e interfaces (Character, Group, DashboardItem)
├── scripts/                 # Puntos de entrada: script.ts (dashboard) e import.ts
├── styles/                  # base.css, index.css, import.css (incluye el layout común), keyboard.css (foco y modo agarrar), drag.css (arrastre) y gridStates.css (esqueletos y colección vacía)
├── utils/                   # dragSort (arrastre), dropZone (decisión de destino), flip (animación), autoScroll, gridKeyboard, gridCards,
│                            # renderer, parsers, stats, announce, moveCharacter, sortCommand, search, channels, styleImport
├── tests/                   # Tests temporales (jsdom + fake-indexeddb), con su propio package.json
├── assets/                  # Imágenes estáticas
├── env.ts                   # Configuración de la base de datos y modo debug
├── index.html               # Dashboard
├── import.html              # Página de importación
├── example.json             # Ejemplo de la estructura de datos
├── tsconfig.json            # Configuración de TypeScript
└── dist/                    # Salida compilada de tsc: lo que ejecuta el navegador
```

## 🧬 Modelo de datos

La app guarda `DashboardItem`, que puede ser un personaje o un grupo (categoría):

```ts
type DashboardItem = (Character & { type: "character" }) | Group;
```

- `Character`: `id?`, `name`, `kakera`, `imgUrl`, `position?`
- `Group`: `id?`, `name`, `position?`, `type: "group"`, `characters`

Los `id` y `position` se generan automáticamente al guardar. Los personajes de una categoría viven dentro del grupo (no como elementos sueltos) y su orden es el de la lista `characters`. Hay un ejemplo completo en `example.json`.

## ⚙️ Configuración

En `env.ts`:

- `database.name`: nombre de la base de datos en IndexedDB (`MudaeManager`).
- `database.tables`: tablas e índices creados automáticamente.
- `debug`: activa o desactiva los logs de consola (por defecto `false`).

## 🩹 Problemas comunes

<details>
<summary><b>No se ven los personajes o la consola da errores de módulos</b></summary>

Compila con `npx -y -p typescript tsc` y sirve el proyecto con `npx -y serve .` (no abras `index.html` directamente).

</details>

<details>
<summary><b>Cambié el código y no se refleja</b></summary>

Vuelve a compilar. Con `tsc --watch` se recompila solo, pero el navegador puede necesitar recargar.

</details>

<details>
<summary><b>Mi colección aparece vacía</b></summary>

Comprueba que abres la misma URL y puerto de siempre (los datos se guardan por origen) y que no se han borrado los datos del sitio. Mira también las DevTools: *Application → IndexedDB → MudaeManager*.

</details>

<details>
<summary><b>Quiero empezar de cero</b></summary>

Borra la base de datos `MudaeManager` desde las DevTools del navegador: *Application → IndexedDB → MudaeManager*.

</details>
