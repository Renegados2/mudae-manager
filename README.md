# Mudae Manager

Gestor local de personajes y grupos de Mudae. Permite importar el resultado de `$mmiks`, guardar los personajes en IndexedDB y visualizarlos en tarjetas con su kakera.

> Aplicación 100% frontend, sin backend ni instalación de dependencias del proyecto. Los datos se guardan en el navegador (IndexedDB).

## Requisitos

- [Node.js](https://nodejs.org/) (incluye `npx`)
- Un navegador moderno con soporte para IndexedDB

## Inicio rápido

Desde la raíz del proyecto:

```powershell
# 1. Compilar TypeScript a dist/
npx -y -p typescript tsc

# 2. Levantar un servidor local
npx -y serve .
```

Abre las URLs que muestra el servidor (normalmente `http://localhost:3000`):

| Página | URL | Descripción |
| --- | --- | --- |
| Dashboard | `/` o `/index.html` | Ver personajes y grupos guardados |
| Importar | `/import.html` | Pegar el resultado de `$mmiks` |

> Es necesario usar un servidor local: la app usa módulos ES y `file://` no los carga correctamente.

## Desarrollo

Para recompilar automáticamente al guardar cambios:

```powershell
npx -y -p typescript tsc --watch
```

En otra terminal, mantén el servidor levantado:

```powershell
npx -y serve .
```

Si tienes TypeScript instalado globalmente, puedes usar directamente `tsc` y `tsc --watch`.

### Comprobar tipos sin generar archivos

```powershell
npx -y -p typescript tsc --noEmit
```

## Cómo importar personajes

1. En Discord, ejecuta `$mmiks` y copia el resultado.
2. Entra en `/import.html`.
3. Pega el texto en el área de texto y pulsa **Add characters**.
4. Ve al dashboard (`/`) para ver los personajes importados.

El parser espera líneas con el formato:

```text
Nombre 103 ka - https://...
```

Las imágenes pasan por un proxy (`images.weserv.nl`) para evitar problemas de CORS.

## Categorías (canales)

Las categorías funcionan como canales de Discord y aparecen en la barra lateral como `# nombre`.

- **Crear:** pulsa `+` junto a *Categories*, escribe el nombre y Enter.
- **Meter un personaje:** arrástralo desde el dashboard sobre el canal de la barra lateral. Para sacarlo, arrástralo desde el canal sobre *Characters*.
- **Abrir:** haz clic en el canal o en su tarjeta del dashboard. Dentro puedes ordenar los personajes con drag & drop.
- **Tarjeta en el dashboard:** la portada es un mosaico con los primeros personajes de la categoría (1: completo · 2: lado a lado · 3: dos arriba y uno abajo a todo el ancho · 4 o más: 2×2).
- **Sort command:** el botón de la cabecera genera los comandos `$sm` con todos los personajes, expandiendo cada categoría en su sitio y con el orden de la categoría.
- **Borrar una categoría** borra también los personajes que contiene (pide confirmación).

## Búsqueda

La barra de la cabecera del dashboard filtra en vivo las tarjetas por nombre (sin distinguir mayúsculas ni tildes; con varias palabras deben aparecer todas). Una categoría aparece también si coincide alguno de sus personajes. `Ctrl+K` (`⌘K` en Mac) la enfoca desde cualquier punto de la página; `Esc` borra la búsqueda y, con la barra vacía, sale del campo. Al cambiar entre el dashboard y un canal la búsqueda se vacía.

## Tests

Los tests viven en `tests/` con su propio `package.json` (solo dependencias de desarrollo; la app sigue sin dependencias). Usan el runner nativo de Node (`node --test`), jsdom y fake-indexeddb. Requieren Node 22 o superior.

```powershell
cd tests
npm install   # solo la primera vez
npm test      # compila con tsc y ejecuta los tests
```

Cubren la lógica de reordenado, los eventos de drag & drop sobre el DOM y la persistencia del orden en IndexedDB.

## Estructura del proyecto

```text
.
├── components/          # Tarjetas de personaje y grupo
├── database/            # Conexión, esquema y DAO de IndexedDB
├── models/              # Tipos e interfaces (Character, Group, DashboardItem)
├── scripts/             # Puntos de entrada: script.ts e import.ts
├── styles/              # Estilos globales
├── utils/               # Parser, renderizado e importación de estilos
├── assets/              # Imágenes estáticas
├── env.ts               # Configuración de la base de datos y modo debug
├── index.html           # Dashboard
├── import.html          # Página de importación
├── example.json         # Ejemplo de la estructura de datos
├── tsconfig.json        # Configuración de TypeScript
└── dist/                # Salida compilada (ignorada por git)
```

## Modelo de datos

La app guarda `DashboardItem`, que puede ser un personaje o un grupo:

```ts
type DashboardItem = (Character & { type: "character" }) | Group;
```

- `Character`: `id?`, `name`, `kakera`, `imgUrl`, `position?`
- `Group`: `id?`, `name`, `position?`, `type: "group"`, `characters`

Los `id` y `position` se generan automáticamente al guardar. Puedes ver un ejemplo completo en `example.json`.

## Configuración

En `env.ts`:

- `database.name`: nombre de la base de datos en IndexedDB (`MudaeManager`).
- `database.tables`: tablas e índices creados automáticamente.
- `debug`: activa/desactiva los logs de consola.

## Problemas comunes

**No se ven los personajes o la consola da errores de módulos.**
Compila con `npx -y -p typescript tsc` y sirve el proyecto con `npx -y serve .` (no abras `index.html` directamente).

**Cambié el código y no se refleja.**
Vuelve a compilar. Con `tsc --watch` se recompila solo, pero el navegador puede necesitar recargar.

**Quiero empezar de cero.**
Borra la base de datos `MudaeManager` desde las DevTools del navegador: *Application → IndexedDB → MudaeManager*.
