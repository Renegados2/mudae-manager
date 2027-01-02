import { createCategory, sortListIntoCategory } from "../../app/actions.js";
import { openCollection, openItems } from "../../app/collections.js";
import Group from "../../domain/group.js";
import { buildListCommand, ListFilter } from "../../domain/mmCommand.js";
import { matchForCategory } from "../../domain/operations.js";
import { parseCharacterList } from "../../domain/parser.js";
import { matchesQuery } from "../../domain/search.js";
import { t } from "../../i18n/index.js";
import { openPicker } from "../categoryPicker/categoryPicker.js";
import { dialogButton } from "../dialog/dialog.js";
import { copyText } from "../sortCommandDialog/sortCommandDialog.js";
import { showToast } from "../toast/toast.js";
import "./filteredList.css";

/*
 * Listas filtradas, en la página de importar: el constructor del comando `$mm…` encima del campo y el botón que lleva a una
 * categoría los personajes de la lista pegada (sin importarla: una lista parcial daría por ausentes a los demás).
 */
export function mountFilteredList(field: HTMLTextAreaElement, actions: HTMLElement | null): void {
    const label = field.labels?.[0] ?? field;
    label.before(commandBuilder());

    const button = dialogButton(t.filtered.sortInto, 'filtered-sort', () => void sortPasted(field));
    button.title = t.filtered.sortIntoHint;
    actions?.prepend(button);
}

function commandBuilder(): HTMLElement {
    const details = document.createElement('details');
    details.className = 'command-builder';
    const summary = document.createElement('summary');
    summary.textContent = t.filtered.builder;

    const labelled = (text: string, control: HTMLElement) => {
        const wrapper = document.createElement('label');
        const span = document.createElement('span');
        span.textContent = text;
        wrapper.append(span, control);
        return wrapper;
    };
    const select = (options: [string, string][]) => {
        const element = document.createElement('select');
        element.append(...options.map(([value, text]) => new Option(text, value)));
        return element;
    };

    const { genders, sources } = t.filtered;
    const gender = select([["", genders[""]], ["w", genders.w], ["h", genders.h]]);
    const source = select([["", sources[""]], ["g", sources.g], ["a", sources.a]]);
    const series = document.createElement('input');
    series.type = 'text';
    series.placeholder = t.filtered.seriesPlaceholder;
    series.autocomplete = 'off';
    series.spellcheck = false;

    const command = document.createElement('input');
    command.type = 'text';
    command.readOnly = true;
    command.className = 'command-builder-output';

    const copy = dialogButton(t.sort.copy, 'command-builder-copy', async () => {
        copy.textContent = await copyText(command.value, command) ? t.sort.copied : t.sort.copyFailed;
        setTimeout(() => { copy.textContent = t.sort.copy; }, 1500);
    });

    const update = () => {
        command.value = buildListCommand({
            gender: gender.value as ListFilter["gender"],
            source: source.value as ListFilter["source"],
            series: series.value,
        });
    };
    details.addEventListener('input', update);
    update();

    const filters = document.createElement('div');
    filters.className = 'command-builder-filters';
    filters.append(labelled(t.filtered.gender, gender), labelled(t.filtered.source, source), labelled(t.filtered.series, series));
    const result = document.createElement('div');
    result.className = 'command-builder-result';
    result.append(labelled(t.filtered.command, command), copy);

    details.append(summary, filters, result);
    return details;
}

/** Una categoría que ya existe (con `id`) o una nueva con ese nombre. */
interface Target { id: number | null; name: string }

async function sortPasted(field: HTMLTextAreaElement): Promise<void> {
    try {
        const { characters, unrecognized } = parseCharacterList(field.value);
        // Aquí también vale una línea con solo el nombre: únicamente se compara con lo que ya se tiene.
        const names = [...characters.map(c => c.name), ...unrecognized];
        if (names.length === 0) {
            showToast(t.filtered.emptyList);
            return;
        }
        const collectionId = (await openCollection()).current.id;
        const items = await openItems();
        const found = matchForCategory(items, names, null).ids.length;
        if (found === 0) {
            showToast(t.filtered.noMatches);
            return;
        }
        if (document.querySelector("dialog[open]")) return;

        const groups: Target[] = items.filter((i): i is Group => i.type === "group").map(g => ({ id: g.id!, name: g.name }));
        const choice = await openPicker<Target>({
            title: t.filtered.pickCategory(found),
            placeholder: t.filtered.pickPlaceholder,
            options: groups,
            search: (all, query) => {
                const shown = all.filter(o => matchesQuery(query, o.name));
                const name = query.trim();
                return name && !all.some(o => o.name === name) ? [...shown, { id: null, name }] : shown;
            },
            paint: (row, option) => { row.textContent = option.id === null ? t.filtered.newCategory(option.name) : `# ${option.name}`; },
            message: (_query, count) => count === 0 ? t.filtered.pickPlaceholder : '',
        });
        if (!choice) return;

        let id = choice.id;
        let created: number | undefined;
        if (id === null) {
            try {
                id = created = (await createCategory(choice.name)).id!;
            } catch (err) {
                console.error("No se pudo crear la categoría:", err);
                showToast(t.category.createFailed);
                return;
            }
        }
        await sortListIntoCategory(collectionId, names, id, created);
    } catch (err) {
        console.error("No se pudo clasificar la lista:", err);
        showToast(t.filtered.failed);
    }
}
