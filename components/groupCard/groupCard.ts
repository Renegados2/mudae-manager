import { DashboardIDB } from "../../database/DAO/indexedDB/DashboardIDB.js";
import Group from "../../models/group";
import { channelHash, notifyDataChanged } from "../../utils/channels.js";
import { characterStats, plural } from "../../utils/stats.js";
import { addStyle } from "../../utils/styleImport.js";

const stylePath = './components/groupCard/groupCard.css';
const linkId = "groupCard";

/** Máximo de personajes que se dibujan en el mosaico de portada (1 y 2 arriba, 3 y 4 abajo). */
const MAX_COVER = 4;

/**
 * Categoría como tarjeta del dashboard global. La portada es un mosaico con los primeros personajes
 * de la categoría (en su orden); al abrirla se entra en su "canal".
 */
export class GroupCard {
    private dashboardIDB = new DashboardIDB()
    private group: Group;

    constructor(group: Group) {
        this.group = group
        addStyle(linkId, stylePath)
    }

    public render(): HTMLDivElement {
        const group = this.group
        const stats = characterStats(group.characters ?? [])
        const count = stats.characters
        const summary = `${plural(count, 'character')} · ${stats.kakera.toLocaleString()} kakera`

        const card = document.createElement('div')
        card.className = "group-card"
        card.id = 'group-' + group.id
        // La categoría también aparece al buscar el nombre de cualquiera de sus personajes.
        card.dataset.search = [group.name, ...(group.characters ?? []).map(c => c.name)].join('\n')
        if (group.id !== undefined) {
            card.dataset.itemId = String(group.id)
            card.dataset.itemType = "group"
        }
        card.dataset.itemName = group.name
        // El foco y el rol de lista los gestiona la cuadrícula (gridKeyboard); Espacio queda para "agarrar".
        card.setAttribute('aria-label', `Category ${group.name}, ${plural(count, 'character')}, ${stats.kakera.toLocaleString()} kakera. Enter to open.`)

        const shell = document.createElement('div')
        shell.className = "group-card-shell"

        const deleteButton = document.createElement('button')
        deleteButton.type = 'button'
        deleteButton.className = 'delButton'
        deleteButton.textContent = 'Delete'
        deleteButton.tabIndex = -1
        deleteButton.setAttribute('aria-label', `Delete category ${group.name}`)

        const info = document.createElement('div')
        info.className = 'group-info'
        const title = document.createElement('h3')
        title.className = 'group-title'
        const hash = document.createElement('span')
        hash.className = 'group-hash'
        hash.textContent = '#'
        title.append(hash, group.name)
        const meta = document.createElement('p')
        meta.className = 'group-meta'
        meta.textContent = summary
        info.append(title, meta)

        shell.append(deleteButton, this.renderCover(), info)
        card.appendChild(shell)

        const open = () => { if (group.id !== undefined) location.hash = channelHash(group.id) }
        card.addEventListener('click', open)
        card.addEventListener('keydown', (e) => {
            if (e.target === card && e.key === 'Enter') {
                e.preventDefault()
                open()
            }
        })

        deleteButton.addEventListener('click', async (e) => {
            e.preventDefault()
            e.stopPropagation()
            if (group.id === undefined) return
            // Borrar una categoría borra también los personajes que contiene.
            if (count > 0 && !confirm(`Delete "${group.name}" and its ${count} character${count === 1 ? '' : 's'}?`)) return
            try {
                await this.dashboardIDB.deleteGroup(group.id)
            } catch (err) {
                console.error("GroupCard: no se pudo borrar la categoría:", err)
            }
            notifyDataChanged() // repinta: si la card estaba desactualizada, desaparece
        })

        return card
    }

    /** 0: marcador · 1: a pantalla completa · 2: 1|2 · 3: 1|2 y 3 debajo a todo el ancho · 4+: 1|2 y 3|4. */
    private renderCover(): HTMLDivElement {
        const shown = (this.group.characters ?? []).slice(0, MAX_COVER)

        const cover = document.createElement('div')
        cover.className = `group-cover cover-${shown.length}`

        if (shown.length === 0) {
            cover.textContent = '#'
            return cover
        }

        for (const character of shown) {
            const img = document.createElement('img')
            img.className = 'cover-img'
            img.src = character.imgUrl
            img.alt = character.name
            img.loading = 'lazy'
            cover.appendChild(img)
        }
        return cover
    }
}
