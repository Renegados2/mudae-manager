import { getDatabase } from "../database/connection.js";
import { DashboardIDB } from "../database/DAO/indexedDB/DashboardIDB.js";
import { debug } from "../env.js";
import Character from "../models/character.js";
import DashboardItem from "../models/dashboardItem.js";
import { parseRawInputCharacters } from "../utils/parsers.js";
import { mountChannelList } from "../components/sidebarChannels/sidebarChannels.js";

const BUTTON_ID = "btnImport"
const TEXTAREA_ID = "rawCharacters"

const DASHBOARD_URL = "index.html"
const MIN_LOADING_MS = 700      // para que la animación se vea aunque la importación sea instantánea
const SUCCESS_HOLD_MS = 1100    // tiempo con el check visible antes de redirigir
const LEAVE_MS = 250            // fundido de salida del panel
const ERROR_SHAKE_MS = 450

var loading = true
var db: IDBDatabase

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

function summarize(added: number, parsed: number): string {
    const skipped = parsed - added
    if (added === 0) return parsed === 1
        ? 'Nothing new: that character was already in your collection.'
        : `Nothing new: all ${parsed} characters were already in your collection.`
    const base = `${added} character${added === 1 ? '' : 's'} added`
    return skipped > 0 ? `${base} · ${skipped} already existed.` : `${base}.`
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

        await waitMinimum(startedAt)
        setState('success', summarize(added, characters.length))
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

async function loadDatabase() {
    db = await getDatabase()
    if (db) loading = false
}

importButton.addEventListener('click', importButtonClick)
// Editar el texto después de un error limpia el aviso.
importData.addEventListener('input', () => { if (state === 'idle' || state === 'error') setState('idle') })

mountChannelList(document.querySelector<HTMLElement>('.sidebar-nav'))

loadDatabase()