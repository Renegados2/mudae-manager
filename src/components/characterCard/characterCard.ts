import Character from "../../domain/character.js";
import { t } from "../../i18n/index.js";
import { setCharacterImage } from "../../lib/characterImage.js";
import "./characterCard.css";

/** Hoja con la esquina doblada, con el mismo trazo que los demás iconos. */
const NOTE_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 3h9l5 5v13H5z"></path><path d="M14 3v5h5"></path><path d="M9 13h6M9 17h4"></path></svg>'

export class CharacterCard {
    private character: Character;
    private onDelete: (character: Character) => void;

    constructor(character: Character, options: { onDelete: (character: Character) => void }) {
        this.character = character
        this.onDelete = options.onDelete
    }

    public render(): HTMLDivElement {
        const { id, name, kakera, imgUrl, note } = this.character

        const card = document.createElement('div')
        card.className = "character-card"
        card.id = 'char-' + id
        card.dataset.search = name
        card.dataset.kakera = String(kakera) // lo lee el filtro por rango
        if (id !== undefined) {
            card.dataset.itemId = String(id)
            card.dataset.itemType = "character"
        }
        card.dataset.itemName = name
        card.setAttribute('aria-label', t.card.label(name, kakera) + (note ? t.note.cardSuffix : ''))
        if (note) card.dataset.note = note

        const shell = document.createElement('div')
        shell.className = 'char-card'

        const deleteButton = document.createElement('button')
        deleteButton.className = 'delButton'
        deleteButton.type = 'button'
        deleteButton.tabIndex = -1
        deleteButton.textContent = t.card.delete
        deleteButton.setAttribute('aria-label', t.card.deleteLabel(name))
        deleteButton.addEventListener('click', () => this.onDelete(this.character))

        const img = document.createElement('img')
        img.loading = 'lazy' // antes que src: si no, la descarga empieza ya
        img.className = 'char-img'
        img.alt = name
        setCharacterImage(img, imgUrl, name)

        const info = document.createElement('div')
        info.className = 'char-info'
        const title = document.createElement('h3')
        title.className = 'char-name'
        title.textContent = name
        title.title = name // la card corta los nombres largos
        const meta = document.createElement('p')
        meta.className = 'char-meta'
        const value = document.createElement('span')
        value.className = 'char-kakera-value'
        value.textContent = kakera.toLocaleString()
        const icon = document.createElement('img')
        icon.src = '/assets/kakera.webp'
        icon.alt = 'Kakera'
        icon.className = 'char-kakera'
        meta.append(value, ' ', icon)
        info.append(title, meta)
        if (note) {
            // El click lo atiende el menú de la card (cardMenu.ts); con teclado se abre desde el menú.
            const noteButton = document.createElement('button')
            noteButton.type = 'button'
            noteButton.className = 'note-btn'
            noteButton.tabIndex = -1
            noteButton.innerHTML = NOTE_ICON
            noteButton.title = note
            noteButton.setAttribute('aria-label', t.note.buttonLabel(name))
            info.append(noteButton)
        }

        shell.append(deleteButton, img, info)
        card.appendChild(shell)
        return card
    }
}
