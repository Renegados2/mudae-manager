import { getAll } from "../data/collectionStore.js";
import { debug } from "../env.js";
import Group from "../domain/group.js";
import DashboardItem from "../domain/dashboardItem.js";
import { renderCards, renderEmptyState, renderSkeletons } from "../grid/renderer.js";
import { DRAG_DROP_EVENT, DropDetail, enableDragSort } from "../grid/dragSort.js";
import { captureGridFocus, enableGridKeyboard } from "../grid/gridKeyboard.js";
import { mountSelection } from "../grid/selection.js";
import { chooseCategory, chooseCopy, deleteCard, deleteCharacters, editNote, fillByKakera, moveSelection, moveToCategory, moveToPosition, renameCategory, saveOrder, showQueuedNotice, sortView } from "../app/actions.js";
import { followOutsideChanges, openCollection, openItems, OpenCollection } from "../app/collections.js";
import { collectionHash, CLEAR_FILTERS_EVENT, currentChannelId, FILTERED_EVENT, notifyDataChanged, onDataChanged, routeCollectionId } from "../app/channels.js";
import { showIntro } from "../app/intro.js";
import { seedExample } from "../app/example.js";
import { isExample } from "../lib/exampleMode.js";
import { takeJump } from "../app/jump.js";
import { nameOf, topLevelCards, visibleCards } from "../grid/gridCards.js";
import { characterStats, collectionStats, formatStats } from "../domain/stats.js";
import { mountAutoSortButton } from "../components/autoSort/autoSort.js";
import { mountSortCommandButton } from "../components/sortCommandDialog/sortCommandDialog.js";
import { mountBackup } from "../components/backupDialog/backupDialog.js";
import { mountCollectionRail } from "../components/collectionRail/collectionRail.js";
import { mountSideMenu } from "../components/sidebar/sideMenu.js";
import { mountStatistics } from "../components/statistics/statistics.js"
import { mountChannelList } from "../components/sidebarChannels/sidebarChannels.js";
import { loadHistory } from "../components/kakeraHistory/kakeraHistory.js";
import { mountQuickFinder } from "../components/quickFinder/quickFinder.js";
import { mountSearchBar } from "../components/searchBar/searchBar.js";
import { mountShortcutsHelp } from "../components/shortcutsHelp/shortcutsHelp.js";
import { openFillDialog, openPositionDialog } from "../components/moveDialogs/moveDialogs.js";
import { t } from "../i18n/index.js";
import { enableCardMenu } from "../components/cardMenu/cardMenu.js";
import "../lib/offline.js";

const cardContainerID = 'character-card-container'
/** Los esqueletos solo aparecen si la lectura tarda más que esto (evita el parpadeo cuando es instantánea). */
const SKELETON_DELAY_MS = 150
/** Cuánto se queda resaltada la card a la que lleva el buscador rápido. */
const FOUND_MS = 2000

const characterCardContainer: HTMLDivElement = document.getElementById(cardContainerID) as HTMLDivElement
const pageTitle = document.querySelector<HTMLElement>('.page-title')
const pageSubtitle = document.querySelector<HTMLElement>('.page-subtitle')

/** Con el dedo se arrastra manteniendo pulsado, y la pista no cabe en la cabecera. */
const hasMouse = window.matchMedia('(pointer: fine)').matches

/** Lápiz junto al título: renombra la categoría abierta. En la colección no se ve. */
const renameButton = document.createElement('button')
renameButton.type = 'button'
renameButton.className = 'rename-btn'
renameButton.textContent = '✎'
renameButton.hidden = true
renameButton.addEventListener('click', () => { if (openGroup) renameCategory(openGroup.id!, openGroup.name) })
document.querySelector('.page-heading')?.after(renameButton)

/** Estadísticas e historial de la colección, junto a su nombre. En el ejemplo no hay historial. */
const statisticsButton = pageTitle && mountStatistics(pageTitle, async () => {
    const { current } = await openCollection()
    return { collection: current, items: await openItems() }
}, isExample ? undefined : loadHistory)

/** Flecha para volver a la colección desde una categoría. Solo en pantallas estrechas, que no ven la barra lateral. */
const backLink = document.createElement('a')
backLink.className = 'back-btn'
backLink.textContent = '←'
backLink.title = t.category.back
backLink.setAttribute('aria-label', t.category.back)
backLink.hidden = true
document.querySelector('.page-heading')?.before(backLink)

/** Encima de las cards de una categoría: meter personajes según su kakera. */
const fillButton = document.createElement('button')
fillButton.type = 'button'
fillButton.className = 'btn-secondary fill-btn'
fillButton.textContent = t.fill.button
fillButton.hidden = true
fillButton.addEventListener('click', async () => {
    const group = openGroup
    if (!group) return
    const items = await openItems()
    if (!document.querySelector('dialog[open]')) openFillDialog(items, group, range => { void fillByKakera(group.id!, range) })
})
characterCardContainer.before(fillButton)

const HOME_TITLE = pageTitle?.textContent ?? ''
const HOME_DOCUMENT_TITLE = document.title

let openGroup: Group | undefined // categoría pintada
let disposeView: (() => void) | null = null
let renderToken = 0
let lastViewKey: number | null | undefined // id del canal pintado, null = dashboard global, undefined = aún nada
let lastCollectionId: number | undefined // colección pintada
let baseSubtitle = '' // subtítulo de la vista sin búsqueda (totales)

/** Pinta el subtítulo: los totales o, con la búsqueda activa, "X of Y" según las cards visibles. */
function updateSubtitle() {
    if (!pageSubtitle) return
    if (characterCardContainer.hasAttribute('data-filtered') && characterCardContainer.getAttribute('aria-busy') !== 'true') {
        const total = topLevelCards(characterCardContainer).length
        pageSubtitle.textContent = t.search.shown(visibleCards(characterCardContainer).length, total)
    } else {
        pageSubtitle.textContent = baseSubtitle
    }
}

/** Si se viene del buscador rápido, lleva la vista y el foco a la card elegida y la resalta un momento. */
function showJump() {
    const id = takeJump()
    const card = id === null ? undefined : topLevelCards(characterCardContainer).find(c => c.dataset.itemId === String(id))
    if (!card) return
    // Un filtro podría estar ocultándola.
    if (characterCardContainer.hasAttribute('data-filtered')) characterCardContainer.dispatchEvent(new Event(CLEAR_FILTERS_EVENT))
    // En microtarea para ir después de `restoreFocus`, que también espera a una.
    queueMicrotask(() => {
        card.focus({ preventScroll: true })
        card.scrollIntoView({ block: 'center' })
        card.classList.add('is-found')
        window.setTimeout(() => card.classList.remove('is-found'), FOUND_MS)
    })
}

/** Activa el arrastre, el teclado y el menú sobre las cards pintadas (`groupId`: la categoría abierta, o null). */
function enableView(groupId: number | null, label: string, onBack?: () => void) {
    const disposeDrag = enableDragSort(characterCardContainer, async (id, position) => {
        const items = await saveOrder(id, groupId, position)
        // Las categorías de la barra lateral siguen el orden de la colección. No se repinta la cuadrícula: ya está en orden.
        if (items.some(i => i.id === id && i.type === 'group')) refreshChannels()
    })
    const pickCategory = (card: HTMLElement) => { void chooseCategory([Number(card.dataset.itemId)], nameOf(card), groupId) }
    const disposeKeys = enableGridKeyboard(characterCardContainer, {
        label,
        onMoveToCategory: pickCategory,
        onBack,
    })
    // El menú devuelve el foco a la card al cerrarse, y el repintado se lo conserva en su sitio nuevo.
    const disposeMenu = enableCardMenu(characterCardContainer, (card, position) =>
        moveToPosition(Number(card.dataset.itemId), groupId, position), pickCategory,
        (card) => renameCategory(Number(card.dataset.itemId), nameOf(card)),
        (card) => chooseCopy([Number(card.dataset.itemId)], nameOf(card), groupId),
        (card) => editNote(Number(card.dataset.itemId), nameOf(card), card.dataset.note ?? ''))
    disposeView = () => { disposeDrag(); disposeKeys(); disposeMenu(); disposeView = null }
}

/** Pinta el dashboard global o, si la URL es `#collection-<id>/channel-<id>`, el canal de esa categoría. */
async function render() {
    const token = ++renderToken

    // Esqueletos: solo al cambiar de vista (o en la primera carga). En un repintado de la misma vista
    // (reordenar, mover, borrar) se quedan las cards actuales y solo se tocan las que cambian.
    characterCardContainer.setAttribute('aria-busy', 'true')
    const viewChanging = lastViewKey === undefined || lastViewKey !== currentChannelId()
        || (routeCollectionId() ?? lastCollectionId) !== lastCollectionId
    if (viewChanging) disposeView?.()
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
    openGroup = group
    renameButton.hidden = backLink.hidden = fillButton.hidden = !group
    if (statisticsButton) statisticsButton.hidden = !!group // son de toda la colección
    if (group) backLink.href = collectionHash(open.current.id)

    disposeView?.() // corta un arrastre a medias: sus cards pueden cambiar de sitio
    if (previousView !== lastViewKey) characterCardContainer.replaceChildren()
    characterCardContainer.removeAttribute('aria-busy')

    if (group) {
        characterCardContainer.dataset.view = 'channel'
        characterCardContainer.dataset.empty = t.category.empty
        characterCardContainer.dataset.groupId = String(group.id)
        if (pageTitle) pageTitle.textContent = `# ${group.name}`
        renameButton.title = t.category.renameLabel(group.name)
        renameButton.setAttribute('aria-label', renameButton.title)
        baseSubtitle = formatStats(characterStats(group.characters ?? [])) + (hasMouse && group.characters.length > 1 ? t.collection.dragHint : '')
        document.title = t.collection.categoryTitle(group.name)

        renderCards(group.characters ?? [], characterCardContainer, (item) => { void deleteCard(item, group.id!) })
        enableView(group.id!, t.collection.categoryListLabel(group.name), () => { location.hash = collectionHash(open.current.id) })
        updateSubtitle()
        restoreFocus(previousView === group.id ? 'same' : 'first')
        showJump()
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

        renderCards(items, characterCardContainer, (item) => { void deleteCard(item, null) })
        enableView(null, t.collection.listLabel)
        updateSubtitle()
        // Al volver de un canal, el foco vuelve a su card de categoría.
        restoreFocus(typeof previousView === 'number' ? previousView : 'same')
        showJump()
    }
}

window.addEventListener('hashchange', render)
onDataChanged(render)
followOutsideChanges()
// Soltar un personaje en el centro de una card de categoría lo mete dentro (la cuadrícula no reordena).
characterCardContainer.addEventListener(DRAG_DROP_EVENT, (e) => {
    const drop = (e as CustomEvent<DropDetail>).detail
    const into = drop.intoGroupId
    if (into === null || drop.itemType !== 'character') return
    e.preventDefault()
    void moveToCategory([drop.id], drop.groupId, into)
})
// La búsqueda filtra sin repintar: el subtítulo pasa a "X of Y" (y vuelve a los totales al vaciarla).
characterCardContainer.addEventListener(FILTERED_EVENT, updateSubtitle)

mountCollectionRail(document.querySelector<HTMLElement>('.collection-rail'))
// La copia de seguridad es de los datos reales: en el ejemplo no se ofrece.
if (!isExample) mountBackup(document.querySelector<HTMLElement>('.sidebar-nav'))
const refreshChannels = mountChannelList(document.querySelector<HTMLElement>('.sidebar-nav'))
mountSideMenu(document.getElementById('side-menu'))
mountShortcutsHelp(document.querySelector<HTMLElement>('.sidebar-footer'))
// La barra de búsqueda va antes que los botones: el CSS los coloca por orden.
mountSearchBar(document.querySelector<HTMLElement>('.content-header'), characterCardContainer)
const paintedGroupId = () => characterCardContainer.dataset.groupId ? Number(characterCardContainer.dataset.groupId) : null
mountSelection(document.querySelector<HTMLElement>('.content-header'), characterCardContainer, {
    onMove: (ids) => chooseCategory(ids, t.characters(ids.length), paintedGroupId()),
    onDelete: (ids) => deleteCharacters(ids, paintedGroupId()),
    onPosition: (ids, total) => openPositionDialog(ids.length, total, position => { void moveSelection(ids, paintedGroupId(), position) }),
    onCopy: (ids) => chooseCopy(ids, t.characters(ids.length), paintedGroupId()),
})
mountAutoSortButton(document.querySelector<HTMLElement>('.content-header'), characterCardContainer, (options) => sortView(paintedGroupId(), options))
mountSortCommandButton(document.querySelector<HTMLElement>('.content-header'), async () => {
    const { current } = await openCollection()
    return { collectionId: current.id, items: await getAll(current.id), order: current.discordOrder ?? {} }
})
mountQuickFinder(document.querySelector<HTMLElement>('.content-header'))

// En el ejemplo, primero se rellena; el aviso pinta la cuadrícula y la barra lateral.
if (isExample) void seedExample().then(notifyDataChanged)
else void render()
showQueuedNotice() // p. ej. el resumen que deja la página de importar