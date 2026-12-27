import { changeItems, openCollection } from "../app/collections.js";
import { onDataChanged } from "../app/channels.js";
import { showIntro } from "../app/intro.js";
import { debug } from "../env.js";
import { addCharacters } from "../domain/operations.js";
import { parseCharacterList } from "../domain/parser.js";
import { keepData } from "../lib/persist.js";
import { mountBackup } from "../components/backupDialog/backupDialog.js";
import { mountCollectionRail } from "../components/collectionRail/collectionRail.js";
import { mountChannelList } from "../components/sidebarChannels/sidebarChannels.js";
import { mountShortcutsHelp } from "../components/shortcutsHelp/shortcutsHelp.js";
import { t } from "../i18n/index.js";
import { queueToast } from "../components/toast/toast.js";

const BUTTON_ID = "btnImport"
const TEXTAREA_ID = "rawCharacters"

const DASHBOARD_URL = "/"
const MIN_LOADING_MS = 700      // para que la animación se vea aunque la importación sea instantánea
const SUCCESS_HOLD_MS = 1800    // tiempo con el check y el resumen visibles antes de redirigir
const LEAVE_MS = 250            // fundido de salida del panel
const ERROR_SHAKE_MS = 450

const importButton = document.getElementById(BUTTON_ID) as HTMLButtonElement;
const importData = document.getElementById(TEXTAREA_ID) as HTMLTextAreaElement;
const importPanel = document.querySelector<HTMLElement>('.import-panel')

type ImportState = 'idle' | 'loading' | 'success' | 'error'

const LABELS: Record<ImportState, string> = {
    idle: t.import.submit,
    loading: t.import.loading,
    success: t.import.success,
    error: t.import.submit,
}

// El botón pasa a tener spinner + check + etiqueta; el estado se pinta con data-state (ver import.css).
const spinner = document.createElement('span')
spinner.className = 'btn-spinner'
spinner.setAttribute('aria-hidden', 'true')
const check = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
check.setAttribute('class', 'btn-check')
check.setAttribute('viewBox', '0 0 24 24')
check.setAttribute('aria-hidden', 'true')
const checkPath = document.createElementNS('http://www.w3.org/2000/svg', 'path')
checkPath.setAttribute('d', 'M5 13l4 4L19 7')
checkPath.setAttribute('fill', 'none')
checkPath.setAttribute('stroke', 'currentColor')
checkPath.setAttribute('stroke-width', '3')
checkPath.setAttribute('stroke-linecap', 'round')
checkPath.setAttribute('stroke-linejoin', 'round')
check.appendChild(checkPath)
const label = document.createElement('span')
label.className = 'btn-label'
importButton.replaceChildren(spinner, check, label)

const status = document.createElement('p')
status.className = 'import-status'
status.setAttribute('role', 'status')
status.setAttribute('aria-live', 'polite')
importButton.parentElement?.insertBefore(status, importButton)

let state: ImportState = 'idle'

function setState(next: ImportState, message = '') {
    state = next
    importButton.dataset.state = next
    importButton.setAttribute('aria-busy', String(next === 'loading'))
    label.textContent = LABELS[next]
    status.textContent = message
    status.dataset.kind = message ? next : ''
    importData.readOnly = next === 'loading' || next === 'success'
}
setState('idle')

const sleep = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms))

async function waitMinimum(startedAt: number) {
    const elapsed = performance.now() - startedAt
    if (elapsed < MIN_LOADING_MS) await sleep(MIN_LOADING_MS - elapsed)
}

async function fail(message: string, startedAt: number) {
    await waitMinimum(startedAt)
    setState('error', message)
    await sleep(ERROR_SHAKE_MS)
    if (state === 'error') importButton.dataset.state = 'idle' // vuelve a poder pulsarse; el mensaje se queda
}

/** "12 new, 3 already in your collection" · "Nothing new: all 15 were already in your collection" */
function summarize(added: number, parsed: number): string {
    const skipped = parsed - added
    if (added === 0) return t.import.nothingNew(parsed)
    if (skipped <= 0) return t.import.added(added)
    return t.import.partial(added, skipped)
}

/** Lista de las líneas que no son un personaje, con el enlace para seguir. */
function showUnrecognized(lines: string[]) {
    const box = document.createElement('div')
    box.className = 'import-unrecognized'
    const details = document.createElement('details')
    details.open = true
    const summary = document.createElement('summary')
    summary.textContent = t.import.unrecognized(lines.length)
    const list = document.createElement('ul')
    list.append(...lines.map(line => {
        const li = document.createElement('li')
        li.textContent = line
        return li
    }))
    details.append(summary, list)
    const link = document.createElement('a')
    link.href = DASHBOARD_URL
    link.textContent = t.import.openCollection
    box.append(details, link)
    importPanel?.append(box)
    box.scrollIntoView?.({ block: 'nearest' })
}

async function importButtonClick() {
    if (state === 'loading' || state === 'success') return

    setState('loading')
    const startedAt = performance.now()
    if (debug) console.log("-----------------  Start import  -----------------");

    try {
        const { characters, unrecognized } = parseCharacterList(importData.value)

        if (debug) console.log(characters);

        if (characters.length === 0) {
            await fail(t.import.noCharacters, startedAt)
            return
        }

        let added = 0
        await changeItems(items => {
            const after = addCharacters(items, characters)
            added = after.length - items.length
            return after
        })
        keepData()

        showIntro(false)
        const summary = summarize(added, characters.length)
        // Se guarda ya para el aviso del dashboard: así llega aunque el usuario se vaya antes de la redirección.
        if (unrecognized.length === 0) queueToast(added > 0 ? t.import.complete(summary) : `${summary}.`)

        await waitMinimum(startedAt)
        // .import-status ya es una región aria-live: el lector de pantalla lee el resumen desde ahí.
        setState('success', summary)
        if (debug) console.log("-----------------  Ended import  -----------------");

        if (unrecognized.length > 0) {
            // Sin redirección: hay que poder leer qué líneas se han quedado fuera.
            showUnrecognized(unrecognized)
            return
        }

        await sleep(SUCCESS_HOLD_MS)
        importPanel?.classList.add('is-leaving')
        await sleep(LEAVE_MS)
        location.assign(DASHBOARD_URL)
    } catch (err) {
        console.error("Import failed:", err)
        await fail(t.import.failed, startedAt)
    }
}

importButton.addEventListener('click', importButtonClick)
// Editar el texto después de un error limpia el aviso.
importData.addEventListener('input', () => { if (state === 'idle' || state === 'error') setState('idle') })

// Con varias colecciones, el título dice a cuál se añade.
const heading = document.getElementById('import-heading')
const defaultHeading = heading?.textContent ?? ''
async function updateHeading() {
    const { collections, current } = await openCollection()
    if (heading) heading.textContent = collections.length > 1 ? t.collections.importHeading(current.name) : defaultHeading
}
onDataChanged(updateHeading)
window.addEventListener('hashchange', updateHeading)
void updateHeading()

mountCollectionRail(document.querySelector<HTMLElement>('.collection-rail'))
mountBackup(document.querySelector<HTMLElement>('.sidebar-nav'))
mountChannelList(document.querySelector<HTMLElement>('.sidebar-nav'))
mountShortcutsHelp(document.querySelector<HTMLElement>('.sidebar-footer'))
