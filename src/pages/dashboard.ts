import { getAll } from "../data/collectionStore.js";
import { debug } from "../env.js";
import Group from "../domain/group.js";
import DashboardItem from "../domain/dashboardItem.js";
import { renderCharacters, renderEmptyState, renderGroupCharacters, renderSkeletons } from "../grid/renderer.js";
import { DRAG_DROP_EVENT, DropDetail, enableDragSort, ReorderHandler } from "../grid/dragSort.js";
import { announce } from "../lib/announce.js";
import { captureGridFocus, enableGridKeyboard } from "../grid/gridKeyboard.js";
import { changeItems, openCollection, OpenCollection } from "../app/collections.js";
import { deleteFromGroup, deleteItem, moveCharacter, moveInGroup, moveItem } from "../domain/operations.js";
import { collectionHash, currentChannelId, FILTERED_EVENT, notifyDataChanged, onDataChanged, routeCollectionId } from "../app/channels.js";
import { showIntro } from "../app/intro.js";
import { topLevelCards, visibleCards } from "../grid/gridCards.js";
import { characterStats, collectionStats, formatStats } from "../domain/stats.js";
import { mountSortCommandButton } from "../components/sortCommandDialog/sortCommandDialog.js";
import { mountBackup } from "../components/backupDialog/backupDialog.js";
import { mountCollectionRail } from "../components/collectionRail/collectionRail.js";
import { mountChannelList } from "../components/sidebarChannels/sidebarChannels.js";
import { mountSearchBar } from "../components/searchBar/searchBar.js";
import { mountShortcutsHelp } from "../components/shortcutsHelp/shortcutsHelp.js";
import { openCategoryPicker, PickerOption } from "../components/categoryPicker/categoryPicker.js";
import { showQueuedToast } from "../components/toast/toast.js";
import { t } from "../i18n/index.js";
import { enableCardMenu } from "../components/cardMenu/cardMenu.js";

const cardContainerID = 'character-card-container'
/** Los esqueletos solo aparecen si la lectura tarda más que esto (evita el parpadeo cuando es instantánea). */
const SKELETON_DELAY_MS = 150

const characterCardContainer: HTMLDivElement = document.getElementById(cardContainerID) as HTMLDivElement
const pageTitle = document.querySelector<HTMLElement>('.page-title')
const pageSubtitle = document.querySelector<HTMLElement>('.page-subtitle')

const HOME_TITLE = pageTitle?.textContent ?? ''
const HOME_DOCUMENT_TITLE = document.title

let disposeView: (() => void) | null = null
let renderToken = 0
let lastViewKey: number | null | undefined // id del canal pintado, null = dashboard global, undefined = aún nada
let lastCollectionId: number | undefined // colección pintada
let baseSubtitle = '' // subtítulo de la vista sin búsqueda (totales)

const openItems = async () => getAll((await openCollection()).current.id)

/** Pinta el subtítulo: los totales o, con la búsqueda activa, "X of Y" según las cards visibles. */
function updateSubtitle() {
    if (!pageSubtitle) return
    const query = document.querySelector<HTMLInputElement>('.search-input')?.value.trim() ?? ''
    if (query && characterCardContainer.getAttribute('aria-busy') !== 'true') {
        const total = topLevelCards(characterCardContainer).length
        pageSubtitle.textContent = t.search.shown(visibleCards(characterCardContainer).length, total)
    } else {
        pageSubtitle.textContent = baseSubtitle
    }
}

/** `M` sobre un personaje: elige una categoría (o el dashboard global, si estamos en un canal) y lo mueve ahí. */
async function moveToCategory(card: HTMLElement, fromGroupId: number | null) {
    const id = Number(card.dataset.itemId)
    const name = card.dataset.itemName ?? t.card.fallbackName
    const groups = (await openItems()).filter((i): i is Group => i.type === "group" && i.id !== fromGroupId)

    const options: PickerOption[] = groups.map(g => ({ id: g.id!, label: g.name }))
    if (fromGroupId !== null) options.unshift({ id: null, label: t.move.toCollection })
    if (options.length === 0) {
        announce(t.move.noCategories)
        return
    }

    const choice = await openCategoryPicker(t.move.toCategory(name), options)
    if (!choice) return
    await moveAndAnnounce(id, fromGroupId, choice.id, name, choice.id === null ? t.move.collection : choice.label)
}

/** Mueve un personaje entre dashboard y categorías, lo anuncia y repinta (tecla `M` y soltar en una categoría). */
async function moveAndAnnounce(id: number, fromGroupId: number | null, toGroupId: number | null, name: string, targetLabel: string) {
    try {
        await changeItems(items => moveCharacter(items, id, fromGroupId, toGroupId))
        announce(t.move.moved(name, targetLabel))
    } catch (err) {
        console.error("No se pudo mover el personaje:", err)
        announce(t.move.failed(name))
    }
    notifyDataChanged()
}

/**
 * Acción del menú de la card (Move to top / position… / bottom): guarda, anuncia y repinta.
 * La card ya tiene el foco (el menú se lo devuelve al cerrarse): el repintado la vuelve a enfocar en su sitio nuevo.
 */
async function moveFromMenu(card: HTMLElement, position: number, total: number, reorder: ReorderHandler) {
    const name = card.dataset.itemName ?? 'item'
    try {
        await reorder(Number(card.dataset.itemId), position)
        announce(t.move.movedToPosition(name, position, total))
    } catch (err) {
        console.error("No se pudo mover la card:", err)
        announce(t.move.failed(name))
    }
    notifyDataChanged()
}

/** Botón o tecla de borrar de una card: guarda y repinta (si falló, la card vuelve a aparecer). */
async function deleteAndRepaint(change: (items: DashboardItem[]) => DashboardItem[]) {
    try {
        await changeItems(change)
    } catch (err) {
        console.error("No se pudo borrar:", err)
    }
    notifyDataChanged()
}

/** Pinta el dashboard global o, si la URL es `#collection-<id>/channel-<id>`, el canal de esa categoría. */
async function render() {
    const token = ++renderToken
    disposeView?.()
    disposeView = null

    // Esqueletos: solo al cambiar de vista (o en la primera carga). En un repintado de la misma vista
    // (reordenar, mover, borrar) se quedan las cards actuales hasta tener las nuevas, para no perder el foco ni el arrastre.
    characterCardContainer.setAttribute('aria-busy', 'true')
    const viewChanging = lastViewKey === undefined || lastViewKey !== currentChannelId()
        || (routeCollectionId() ?? lastCollectionId) !== lastCollectionId
    let earlyRestoreFocus: ReturnType<typeof captureGridFocus> | null = null
    const skeletonTimer = viewChanging
        ? window.setTimeout(() => {
            if (token !== renderToken) return // un render más nuevo pinta los suyos
            earlyRestoreFocus = captureGridFocus(characterCardContainer)
            renderSkeletons(characterCardContainer)
        }, SKELETON_DELAY_MS)
        : undefined

    let items: DashboardItem[]
    let open: OpenCollection
    try {
        open = await openCollection()
        items = await getAll(open.current.id)
    } catch (err) {
        console.error("No se pudo leer el dashboard:", err)
        if (token === renderToken) {
            characterCardContainer.replaceChildren()
            characterCardContainer.removeAttribute('aria-busy')
        }
        return
    } finally {
        window.clearTimeout(skeletonTimer)
    }
    if (token !== renderToken) return // llegó otro render mientras leíamos la DB
    showIntro(open.collections.length === 1 && items.length === 0) // en una segunda colección vacía basta el aviso corto

    if (debug) {
        console.log("Dashboard items:");
        console.log(items);
    }

    const channelId = currentChannelId()
    const group = channelId === null
        ? undefined
        : items.find((item): item is Group => item.type === "group" && item.id === channelId)

    if (channelId !== null && !group) {
        location.hash = collectionHash(open.current.id) // categoría inexistente: vuelve al dashboard global (el hashchange vuelve a pintar)
        return
    }

    // Si el foco estaba en una card, se recupera tras repintar (el repintado la destruye).
    // Si ya se quitaron las cards para poner esqueletos, vale lo que se capturó entonces.
    const restoreFocus = earlyRestoreFocus ?? captureGridFocus(characterCardContainer)
    const previousView = lastCollectionId === open.current.id ? lastViewKey : undefined
    lastCollectionId = open.current.id
    lastViewKey = group ? group.id! : null

    characterCardContainer.replaceChildren()
    characterCardContainer.removeAttribute('aria-busy')

    if (group) {
        characterCardContainer.dataset.view = 'channel'
        characterCardContainer.dataset.empty = t.category.empty
        characterCardContainer.dataset.groupId = String(group.id)
        if (pageTitle) pageTitle.textContent = `# ${group.name}`
        baseSubtitle = t.collection.categorySubtitle(formatStats(characterStats(group.characters ?? [])))
        document.title = t.collection.categoryTitle(group.name)

        renderGroupCharacters(group, characterCardContainer, (characterId) =>
            deleteAndRepaint(current => deleteFromGroup(current, group.id!, characterId)))
        const reorder: ReorderHandler = async (id, newPosition) => {
            await changeItems(current => moveInGroup(current, group.id!, id, newPosition))
        }
        const disposeDrag = enableDragSort(characterCardContainer, reorder)
        const disposeKeys = enableGridKeyboard(characterCardContainer, {
            label: t.collection.categoryListLabel(group.name),
            onMoveToCategory: (card) => { void moveToCategory(card, group.id!) },
            onBack: () => { location.hash = collectionHash(open.current.id) },
        })
        const disposeMenu = enableCardMenu(characterCardContainer, (card, position, total) =>
            moveFromMenu(card, position, total, reorder))
        disposeView = () => { disposeDrag(); disposeKeys(); disposeMenu() }
        updateSubtitle()
        restoreFocus(previousView === group.id ? 'same' : 'first')
    } else {
        characterCardContainer.dataset.view = 'home'
        characterCardContainer.dataset.empty = `${t.collection.emptyTitle}. ${t.collection.emptyLink}${t.collection.emptyText}`
        delete characterCardContainer.dataset.groupId
        // Con la colección inicial sin tocar se quedan los títulos de la página, que son los que explican qué es la app.
        const named = open.collections.length > 1 || open.current.name !== t.collections.defaultName
        if (pageTitle) pageTitle.textContent = named ? open.current.name : HOME_TITLE
        baseSubtitle = formatStats(collectionStats(items))
        document.title = named ? t.collections.documentTitle(open.current.name) : HOME_DOCUMENT_TITLE

        if (items.length === 0) {
            // Sin personajes ni categorías: mensaje con enlace a importar. No es una lista (ni se arrastra ni se navega).
            characterCardContainer.removeAttribute('role')
            characterCardContainer.removeAttribute('aria-label')
            renderEmptyState(characterCardContainer)
            updateSubtitle()
            return
        }

        renderCharacters(items, characterCardContainer, (id) => deleteAndRepaint(current => deleteItem(current, id)))
        const reorder: ReorderHandler = async (id, newPosition) => {
            await changeItems(current => moveItem(current, id, newPosition))
        }
        const disposeDrag = enableDragSort(characterCardContainer, reorder)
        const disposeKeys = enableGridKeyboard(characterCardContainer, {
            label: t.collection.listLabel,
            onMoveToCategory: (card) => { void moveToCategory(card, null) },
        })
        const disposeMenu = enableCardMenu(characterCardContainer, (card, position, total) =>
            moveFromMenu(card, position, total, reorder))
        disposeView = () => { disposeDrag(); disposeKeys(); disposeMenu() }
        updateSubtitle()
        // Al volver de un canal, el foco vuelve a su card de categoría.
        restoreFocus(typeof previousView === 'number' ? previousView : 'same')
    }
}

window.addEventListener('hashchange', render)
onDataChanged(render)
// Soltar un personaje en el centro de una card de categoría lo mete dentro (la cuadrícula no reordena).
characterCardContainer.addEventListener(DRAG_DROP_EVENT, (e) => {
    const drop = (e as CustomEvent<DropDetail>).detail
    const into = drop.intoGroupId
    if (into === null || drop.itemType !== 'character') return
    e.preventDefault()
    const nameOfItem = (id: number, fallback: string) =>
        characterCardContainer.querySelector<HTMLElement>(`[data-item-id="${id}"]`)?.dataset.itemName ?? fallback
    void moveAndAnnounce(drop.id, drop.groupId, into, nameOfItem(drop.id, 'character'), nameOfItem(into, t.category.fallbackName))
})
// La búsqueda filtra sin repintar: el subtítulo pasa a "X of Y" (y vuelve a los totales al vaciarla).
characterCardContainer.addEventListener(FILTERED_EVENT, updateSubtitle)

mountCollectionRail(document.querySelector<HTMLElement>('.collection-rail'))
mountBackup(document.querySelector<HTMLElement>('.sidebar-nav'))
mountChannelList(document.querySelector<HTMLElement>('.sidebar-nav'))
mountShortcutsHelp(document.querySelector<HTMLElement>('.sidebar-footer'))
// La barra de búsqueda va antes que el botón: el CSS los coloca por orden.
mountSearchBar(document.querySelector<HTMLElement>('.content-header'), characterCardContainer)
mountSortCommandButton(document.querySelector<HTMLElement>('.content-header'), openItems)

render()
showQueuedToast() // p. ej. el resumen que deja la página de importar