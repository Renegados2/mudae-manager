# Mudae Manager

App 100% frontend (TypeScript, sin backend ni dependencias de runtime) para gestionar personajes del bot de Discord Mudae. Los datos viven en IndexedDB del navegador. El usuario habla español: responde en español; el código y los identificadores van en inglés, los comentarios en español.

## Comandos

```bash
npx tsc                       # compila a dist/ (el navegador ejecuta dist/, no los .ts)
npx serve .                   # servidor local; usa siempre la misma URL (IndexedDB es por origen)
npx tsc --noEmit --noUnusedLocals --noUnusedParameters   # comprobación de código muerto
```

**Después de tocar un `.ts`, recompila**: `dist/` es lo que se sirve. El proyecto no tiene tests (decisión del usuario): no los añadas ni crees una carpeta `tests/`.

## Arquitectura

- `scripts/script.ts`: dashboard. Router por hash: vacío = dashboard global, `#channel-<id>` = categoría. `render()` repinta todo y descarta renders obsoletos con un token. Cualquier cambio de datos termina en `notifyDataChanged()` (`utils/channels.ts`), que provoca el repintado.
- `scripts/import.ts`: página de importar (máquina de estados idle/loading/success/error y redirección).
- `database/DAO/`: acceso a IndexedDB (`DashboardIDB`). `DashboardItem = Character | Group`; los personajes de una categoría viven dentro de `group.characters[]`, no como items de primer nivel.
- `components/`: cada componente tiene su `.ts` y su `.css` (se carga con `addStyle`): `characterCard`, `groupCard` (portada en mosaico), `sidebarChannels` (categorías como `# canal`), `searchBar`, `sortCommandDialog`, `categoryPicker`, `shortcutsHelp`.
- `utils/`:
  - `dragSort.ts`: drag & drop del ratón y modo «agarrar» con teclado (comparten `persist` y una cola de guardado serializada).
  - `gridKeyboard.ts`: navegación con flechas (roving tabindex), `M`, `Supr`, `Esc`.
  - `gridCards.ts`: selectores y geometría de filas compartidos.
  - `announce.ts`: región `aria-live`.
  - `moveCharacter.ts`: mover entre dashboard y categorías (lo usan la barra lateral y la tecla `M`).
  - `sortCommand.ts`: genera el comando `$sm`.
  - `search.ts`: coincidencia por «contiene las letras», sin tildes ni mayúsculas.

## Reglas del dominio

- **`$sm`**: separador `" $ "`, máximo 2000 caracteres por comando, un nombre nunca se parte entre comandos, y se envía primero el bloque de posiciones altas (el comando que lleva el nº 1 va el último). Las categorías se expanden en su sitio usando su propio orden. Constantes en `utils/sortCommand.ts`.
- **Borrar una categoría borra sus personajes** (con confirmación).
- **Búsqueda**: el texto buscado debe estar contenido en el nombre; una categoría también aparece por los nombres de sus personajes.
- **Teclado**: `Espacio` agarra una tarjeta, `Enter` abre una categoría. No usar `Alt`+flechas (chocan con Atrás/Adelante del navegador).

## Convenciones y trampas

- **Saltos de línea**: los `.ts` están en CRLF; los `dist/*.js` mezclan CRLF y LF; `index.html` está en LF. Conserva los de cada archivo al editar (no normalices).
- **`dist/` y git**: `.gitignore` ignora `dist`, pero 18 archivos antiguos están rastreados. Los nuevos no se subirían: decisión pendiente del usuario (quitar `dist` del `.gitignore` o compilar en el despliegue). No lo cambies sin preguntar.
- `env.ts` tiene `debug = true` (llena la consola al importar); decisión del usuario.
- Texto del usuario/personaje: se pinta con `textContent`, nunca con `innerHTML`, para evitar inyección (`CharacterCard` es la excepción heredada: no interpolar ahí datos nuevos sin escapar).
- Módulos: ES modules con extensión `.js` en los imports de los `.ts`.
- Mantén los cambios mínimos: el usuario prefiere tocar el menor número de archivos posible.

## Cómo verificar

- Sin tests automáticos: comprueba con `npx tsc --noEmit --noUnusedLocals --noUnusedParameters` y probando a mano en el navegador.
- Lo visual (mosaico, animaciones, foco, arrastre real) y el táctil no se han probado nunca en un navegador real: dilo siempre que sea relevante.

## Pendiente conocido

- Drag HTML5 en táctil no funciona bien (habría que pasar a pointer events).
- `Ctrl+K` sigue siendo un filtro de la cuadrícula; no se decidió si pasa a ser un selector rápido tipo Discord.
- `guide.md` son notas obsoletas (se propuso borrarlo).
- `changePosition` reescribe todos los items en cada movimiento (costoso con colecciones de cientos).
