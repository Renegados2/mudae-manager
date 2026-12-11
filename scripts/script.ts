import { DashboardIDB } from "../database/DAO/indexedDB/DashboardIDB.js";
import { debug } from "../env.js";
import Group from "../models/group.js";
import { renderCharacters, renderGroupCharacters } from "../utils/renderer.js";
import { enableDragSort } from "../utils/dragSort.js";
import { announce } from "../utils/announce.js";
import { captureGridFocus, enableGridKeyboard } from "../utils/gridKeyboard.js";
import { moveCharacter } from "../utils/moveCharacter.js";
import { currentChannelId, notifyDataChanged, onDataChanged } from "../utils/channels.js";
import { mountSortCommandButton } from "../components/sortCommandDialog/sortCommandDialog.js";
import { mountChannelList } from "../components/sidebarChannels/sidebarChannels.js";
import { mountSearchBar } from "../components/searchBar/searchBar.js";
import { mountShortcutsHelp } from "../components/shortcutsHelp/shortcutsHelp.js";
import { openCategoryPicker, PickerOption } from "../components/categoryPicker/categoryPicker.js";

const cardContainerID = 'character-card-container'

const dashboardDao = new DashboardIDB();

const characterCardContainer: HTMLDivElement = document.getElementById(cardContainerID) as HTMLDivElement
const pageTitle = document.querySelector<HTMLElement>('.page-title')
const pageSubtitle = document.querySelector<HTMLElement>('.page-subtitle')

const HOME_TITLE = pageTitle?.textContent ?? 'Characters'
const HOME_SUBTITLE = pageSubtitle?.textContent ?? ''
const HOME_DOCUMENT_TITLE = document.title

let disposeView: (() => void) | null = null
let renderToken = 0
let lastViewKey: number | null | undefined // id del canal pintado, null = dashboard global, undefined = aún nada

/** `M` sobre un personaje: elige una categoría (o el dashboard global, si estamos en un canal) y lo mueve ahí. */
async function moveToCategory(card: HTMLElement, fromGroupId: number | null) {
    const id = Number(card.dataset.itemId)
    const name = card.dataset.itemName ?? 'character'
    const groups = (await dashboardDao.getAll()).filter((i): i is Group => i.type === "group" && i.id !== fromGroupId)

    const options: PickerOption[] = groups.map(g => ({ id: g.id!, label: g.name }))
    if (fromGroupId !== null) options.unshift({ id: null, label: 'Characters (dashboard)' })
    if (options.length === 0) {
        announce('There are no categories yet. Create one with the + button in the sidebar.')
        return
    }

    const choice = await openCategoryPicker(`Move ${name} to…`, options)
    if (!choice) return
    try {
        await moveCharacter(dashboardDao, id, fromGroupId, choice.id)
        announce(`Moved ${name} to ${choice.id === null ? 'the dashboard' : choice.label}.`)
    } catch (err) {
        console.error("No se pudo mover el personaje:", err)
        announce(`Could not move ${name}.`)
    }
    notifyDataChanged()
}

/** Pinta el dashboard global o, si la URL es `#channel-<id>`, el canal de esa categoría. */
async function render() {
    const token = ++renderToken
    disposeView?.()
    disposeView = null

    const items = await dashboardDao.getAll()
    if (token !== renderToken) return // llegó otro render mientras leíamos la DB

    if (debug) {
        console.log("Dashboard items:");
        console.log(items);
    }

    const channelId = currentChannelId()
    const group = channelId === null
        ? undefined
        : items.find((item): item is Group => item.type === "group" && item.id === channelId)

    if (channelId !== null && !group) {
        location.hash = '' // categoría inexistente: vuelve al dashboard global (el hashchange vuelve a pintar)
        return
    }

    // Si el foco estaba en una card, se recupera tras repintar (el repintado la destruye).
    const restoreFocus = captureGridFocus(characterCardContainer)
    const previousView = lastViewKey
    lastViewKey = group ? group.id! : null

    characterCardContainer.replaceChildren()

    if (group) {
        const count = group.characters.length
        characterCardContainer.dataset.view = 'channel'
        characterCardContainer.dataset.groupId = String(group.id)
        if (pageTitle) pageTitle.textContent = `# ${group.name}`
        if (pageSubtitle) pageSubtitle.textContent = `${count} character${count === 1 ? '' : 's'} · drag to reorder`
        document.title = `# ${group.name} | Mudae Manager`

        renderGroupCharacters(group, characterCardContainer, async (characterId) => {
            // Un personaje de categoría no es un item top-level: se saca de la categoría y luego se borra.
            await dashboardDao.removeCharacterFromGroup(characterId, group.id!)
            await dashboardDao.delete(characterId)
            notifyDataChanged()
        })
        const disposeDrag = enableDragSort(characterCardContainer, (id, newPosition) =>
            dashboardDao.changePositionInGroup(group.id!, id, newPosition))
        const disposeKeys = enableGridKeyboard(characterCardContainer, {
            label: `Characters in ${group.name}`,
            onMoveToCategory: (card) => { void moveToCategory(card, group.id!) },
            onBack: () => { location.hash = '' },
        })
        disposeView = () => { disposeDrag(); disposeKeys() }
        restoreFocus(previousView === group.id ? 'same' : 'first')
    } else {
        characterCardContainer.dataset.view = 'home'
        delete characterCardContainer.dataset.groupId
        if (pageTitle) pageTitle.textContent = HOME_TITLE
        if (pageSubtitle) pageSubtitle.textContent = HOME_SUBTITLE
        document.title = HOME_DOCUMENT_TITLE

        renderCharacters(items, characterCardContainer)
        const disposeDrag = enableDragSort(characterCardContainer, (id, newPosition) =>
            dashboardDao.changePosition(id, newPosition))
        const disposeKeys = enableGridKeyboard(characterCardContainer, {
            label: 'Characters and categories',
            onMoveToCategory: (card) => { void moveToCategory(card, null) },
        })
        disposeView = () => { disposeDrag(); disposeKeys() }
        // Al volver de un canal, el foco vuelve a su card de categoría.
        restoreFocus(typeof previousView === 'number' ? previousView : 'same')
    }
}

window.addEventListener('hashchange', render)
onDataChanged(render)

mountChannelList(document.querySelector<HTMLElement>('.sidebar-nav'))
mountShortcutsHelp(document.querySelector<HTMLElement>('.sidebar-footer'))
// La barra de búsqueda va antes que el botón: el CSS los coloca por orden.
mountSearchBar(document.querySelector<HTMLElement>('.content-header'), characterCardContainer)
mountSortCommandButton(document.querySelector<HTMLElement>('.content-header'), () => dashboardDao.getAll())

render()