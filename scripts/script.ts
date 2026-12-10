import { DashboardIDB } from "../database/DAO/indexedDB/DashboardIDB.js";
import { debug } from "../env.js";
import Group from "../models/group.js";
import { renderCharacters, renderGroupCharacters } from "../utils/renderer.js";
import { enableDragSort } from "../utils/dragSort.js";
import { currentChannelId, notifyDataChanged, onDataChanged } from "../utils/channels.js";
import { mountSortCommandButton } from "../components/sortCommandDialog/sortCommandDialog.js";
import { mountChannelList } from "../components/sidebarChannels/sidebarChannels.js";
import { mountSearchBar } from "../components/searchBar/searchBar.js";

const cardContainerID = 'character-card-container'

const dashboardDao = new DashboardIDB();

const characterCardContainer: HTMLDivElement = document.getElementById(cardContainerID) as HTMLDivElement
const pageTitle = document.querySelector<HTMLElement>('.page-title')
const pageSubtitle = document.querySelector<HTMLElement>('.page-subtitle')

const HOME_TITLE = pageTitle?.textContent ?? 'Characters'
const HOME_SUBTITLE = pageSubtitle?.textContent ?? ''
const HOME_DOCUMENT_TITLE = document.title

let disposeDragSort: (() => void) | null = null
let renderToken = 0

/** Pinta el dashboard global o, si la URL es `#channel-<id>`, el canal de esa categoría. */
async function render() {
    const token = ++renderToken
    disposeDragSort?.()
    disposeDragSort = null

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
        disposeDragSort = enableDragSort(characterCardContainer, (id, newPosition) =>
            dashboardDao.changePositionInGroup(group.id!, id, newPosition))
    } else {
        characterCardContainer.dataset.view = 'home'
        delete characterCardContainer.dataset.groupId
        if (pageTitle) pageTitle.textContent = HOME_TITLE
        if (pageSubtitle) pageSubtitle.textContent = HOME_SUBTITLE
        document.title = HOME_DOCUMENT_TITLE

        renderCharacters(items, characterCardContainer)
        disposeDragSort = enableDragSort(characterCardContainer, (id, newPosition) =>
            dashboardDao.changePosition(id, newPosition))
    }
}

window.addEventListener('hashchange', render)
onDataChanged(render)

mountChannelList(document.querySelector<HTMLElement>('.sidebar-nav'))
// La barra de búsqueda va antes que el botón: el CSS los coloca por orden.
mountSearchBar(document.querySelector<HTMLElement>('.content-header'), characterCardContainer)
mountSortCommandButton(document.querySelector<HTMLElement>('.content-header'), () => dashboardDao.getAll())

render()