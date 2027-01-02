import { importCharacters } from "../app/actions.js";
import { followOutsideChanges, openCollection, openItems } from "../app/collections.js";
import { onDataChanged } from "../app/channels.js";
import { showIntro } from "../app/intro.js";
import { debug } from "../env.js";
import { getAll } from "../data/collectionStore.js";
import Character from "../domain/character.js";
import { diffImport } from "../domain/importDiff.js";
import { parseCharacterList } from "../domain/parser.js";
import { keepData } from "../lib/persist.js";
import { mountFilteredList } from "../components/filteredList/filteredList.js";
import { mountBackup } from "../components/backupDialog/backupDialog.js";
import { importReview } from "../components/importReview/importReview.js";
import { mountCollectionRail } from "../components/collectionRail/collectionRail.js";
import { mountHistory } from "../components/kakeraHistory/kakeraHistory.js";
import { mountQuickFinder } from "../components/quickFinder/quickFinder.js";
import { mountSideMenu } from "../components/sidebar/sideMenu.js";
import { mountStatistics } from "../components/statistics/statistics.js"
import { mountChannelList } from "../components/sidebarChannels/sidebarChannels.js";
import { mountShortcutsHelp } from "../components/shortcutsHelp/shortcutsHelp.js";
import { t } from "../i18n/index.js";
import "../lib/offline.js";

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

/** Revisión abierta y la colección que se está revisando. */
let review: { element: HTMLElement; collectionId: number } | null = null

function closeReview() {
    review?.element.remove()
    review = null
    if (importPanel) importPanel.hidden = false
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

        const collectionId = (await openCollection()).current.id
        const diff = diffImport(await getAll(collectionId), characters)
        // Si solo hay personajes nuevos (la primera vez) o no cambia nada, no hay nada que revisar.
        if (diff.updated.length + diff.missing.length + unrecognized.length === 0) {
            await save(collectionId, characters, [], startedAt)
            return
        }

        const element = importReview({
            diff,
            unrecognized,
            onSave: (remove) => {
                closeReview()
                importButton.focus()
                setState('loading')
                void save(collectionId, characters, remove, performance.now())
            },
            onBack: () => {
                closeReview()
                importData.focus()
            },
        })
        setState('idle')
        review = { element, collectionId }
        if (importPanel) importPanel.hidden = true
        importPanel?.after(element)
        window.scrollTo(0, 0)
        element.querySelector('h2')?.focus()
    } catch (err) {
        console.error("Import failed:", err)
        await fail(t.import.failed, startedAt)
    }
}

/** Guarda la importación en la colección que se ha comparado y pasa al dashboard. */
async function save(collectionId: number, characters: Character[], remove: Character[], startedAt: number) {
    try {
        const summary = await importCharacters(collectionId, characters, remove)
        keepData()

        showIntro(false)
        await waitMinimum(startedAt)
        // .import-status ya es una región aria-live: el lector de pantalla lee el resumen desde ahí.
        setState('success', summary || t.import.unchanged)
        if (debug) console.log("-----------------  Ended import  -----------------");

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

// Con varias colecciones, el título dice a cuál se añade. Al cambiar de colección se cierra la revisión.
const heading = document.getElementById('import-heading')
const defaultHeading = heading?.textContent ?? ''
async function collectionChanged() {
    const { collections, current } = await openCollection()
    // La revisión compara con una colección concreta: si se abre otra, ya no vale.
    if (review && review.collectionId !== current.id) closeReview()
    if (heading) heading.textContent = collections.length > 1 ? t.collections.importHeading(current.name) : defaultHeading
}
onDataChanged(collectionChanged)
window.addEventListener('hashchange', collectionChanged)
void collectionChanged()
followOutsideChanges()

// Con Atrás, el navegador puede devolver esta página tal como se quedó al salir: importada y ya desvanecida.
window.addEventListener('pageshow', (e) => {
    if (!e.persisted || state !== 'success') return
    importPanel?.classList.remove('is-leaving')
    importData.value = ''
    setState('idle')
})

mountCollectionRail(document.querySelector<HTMLElement>('.collection-rail'))
mountFilteredList(importData, importButton.parentElement)
mountStatistics(document.querySelector<HTMLElement>('.sidebar-nav'), async () => {
    const { current } = await openCollection()
    return { collection: current, items: await openItems() }
})
mountHistory(document.querySelector<HTMLElement>('.sidebar-nav'))
mountBackup(document.querySelector<HTMLElement>('.sidebar-nav'))
mountChannelList(document.querySelector<HTMLElement>('.sidebar-nav'))
mountQuickFinder(document.querySelector<HTMLElement>('.content-header'))
mountShortcutsHelp(document.querySelector<HTMLElement>('.sidebar-footer'))
mountSideMenu(document.getElementById('side-menu'))
