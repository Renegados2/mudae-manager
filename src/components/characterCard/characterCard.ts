import Character from "../../domain/character.js";
import { t } from "../../i18n/index.js";
import "./characterCard.css";

export class CharacterCard {
    private character: Character;
    private onDelete: (id: number) => void | Promise<void>;

    constructor(character: Character, options: { onDelete: (id: number) => void | Promise<void> }) {
        this.character = character
        this.onDelete = options.onDelete
    }

    public render(): HTMLDivElement {
        const { id, name, kakera, imgUrl } = this.character

        const card = document.createElement('div')
        card.className = "character-card"
        card.id = 'char-' + id
        card.dataset.search = name
        if (id !== undefined) {
            card.dataset.itemId = String(id)
            card.dataset.itemType = "character"
        }
        card.dataset.itemName = name
        card.setAttribute('aria-label', t.card.label(name, kakera))

        const shell = document.createElement('div')
        shell.className = 'char-card'

        const deleteButton = document.createElement('button')
        deleteButton.className = 'delButton'
        deleteButton.type = 'button'
        deleteButton.tabIndex = -1
        deleteButton.textContent = t.card.delete
        deleteButton.setAttribute('aria-label', t.card.deleteLabel(name))
        deleteButton.addEventListener('click', () => {
            if (id === undefined) return
            void this.onDelete(id)
            card.remove()
        })

        const img = document.createElement('img')
        img.loading = 'lazy' // antes que src: si no, la descarga empieza ya
        img.className = 'char-img'
        img.alt = name
        img.src = imgUrl

        const info = document.createElement('div')
        info.className = 'char-info'
        const title = document.createElement('h3')
        title.className = 'char-name'
        title.textContent = name
        const meta = document.createElement('p')
        meta.className = 'char-meta'
        const value = document.createElement('span')
        value.className = 'char-kakera-value'
        value.textContent = String(kakera)
        const icon = document.createElement('img')
        icon.src = '/assets/kakera.webp'
        icon.alt = 'Kakera'
        icon.className = 'char-kakera'
        meta.append(value, ' ', icon)
        info.append(title, meta)

        shell.append(deleteButton, img, info)
        card.appendChild(shell)
        return card
    }
}
