import { DashboardIDB } from "../database/DAO/indexedDB/DashboardIDB.js";
import { debug } from "../env.js";
import Character from "../models/character.js";
import DashboardItem from "../models/dashboardItem.js";
import { parseRawInputCharacters } from "../utils/parsers.js";
import { mountChannelList } from "../components/sidebarChannels/sidebarChannels.js";
import { mountShortcutsHelp } from "../components/shortcutsHelp/shortcutsHelp.js";
import { queueToast } from "../components/toast/toast.js";

const BUTTON_ID = "btnImport"
const TEXTAREA_ID = "rawCharacters"

const DASHBOARD_URL = "index.html"
const MIN_LOADING_MS = 700      // para que la animación se vea aunque la importación sea instantánea
const SUCCESS_HOLD_MS = 1800    // tiempo con el check y el resumen visibles antes de redirigir
const LEAVE_MS = 250            // fundido de salida del panel
const ERROR_SHAKE_MS = 450

const importButton = document.getElementById(BUTTON_ID) as HTMLButtonElement;
const importData = document.getElementById(TEXTAREA_ID) as HTMLTextAreaElement;
const importPanel = document.querySelector<HTMLElement>('.import-panel')

type ImportState = 'idle' | 'loading' | 'success' | 'error'

const LABELS: Record<ImportState, string> = {
    idle: importButton.textContent?.trim() || 'Add characters',
    loading: 'Importing…',
    success: 'Imported',
    error: 'Add characters',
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
    if (added === 0) return parsed === 1
        ? 'Nothing new: it was already in your collection'
        : `Nothing new: all ${parsed.toLocaleString()} were already in your collection`
    if (skipped <= 0) return `${added.toLocaleString()} new character${added === 1 ? '' : 's'}`
    return `${added.toLocaleString()} new, ${skipped.toLocaleString()} already in your collection`
}

async function importButtonClick() {
    if (state === 'loading' || state === 'success') return

    setState('loading')
    const startedAt = performance.now()
    if (debug) console.log("-----------------  Start import  -----------------");

    try {
        const characters: Character[] = await parseRawInputCharacters(importData.value)

        if (debug) console.log(characters);

        if (characters.length === 0) {
            await fail('No characters found. Paste the $mmiks output first.', startedAt)
            return
        }

        const dashboardItems: DashboardItem[] = characters.map(char => ({
            ...char,
            type: "character" as const
        }));

        const dashboardDao = new DashboardIDB()
        const added = await dashboardDao.saveBulk(dashboardItems)

        const summary = summarize(added, characters.length)
        // Se guarda ya para el aviso del dashboard: así llega aunque el usuario se vaya antes de la redirección.
        queueToast(added > 0 ? `Import complete: ${summary}.` : `${summary}.`)

        await waitMinimum(startedAt)
        // .import-status ya es una región aria-live: el lector de pantalla lee el resumen desde ahí.
        setState('success', summary)
        if (debug) console.log("-----------------  Ended import  -----------------");

        await sleep(SUCCESS_HOLD_MS)
        importPanel?.classList.add('is-leaving')
        await sleep(LEAVE_MS)
        location.assign(DASHBOARD_URL)
    } catch (err) {
        console.error("Import failed:", err)
        await fail('Import failed. Nothing was saved; check the console for details.', startedAt)
    }
}

importButton.addEventListener('click', importButtonClick)
// Editar el texto después de un error limpia el aviso.
importData.addEventListener('input', () => { if (state === 'idle' || state === 'error') setState('idle') })

mountChannelList(document.querySelector<HTMLElement>('.sidebar-nav'))
mountShortcutsHelp(document.querySelector<HTMLElement>('.sidebar-footer'))
