import { buildAddCustom, isImgurImage } from "../domain/addCustom.js";
import { t } from "../i18n/index.js";
import { setCharacterImage } from "../lib/characterImage.js";
import { mountSideMenu } from "../components/sidebar/sideMenu.js";

const byId = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const form = byId<HTMLFormElement>("customForm");
const name = byId<HTMLInputElement>("customName");
const gender = byId<HTMLSelectElement>("customGender");
const roulette = byId<HTMLSelectElement>("customRoulette");
const image = byId<HTMLInputElement>("customImage");
const output = byId<HTMLTextAreaElement>("customOutput");
const status = byId("customStatus");
const preview = byId("customPreview");
const copy = byId<HTMLButtonElement>("customCopy");

let shownImage = "";

function showImage(link: string): void {
    if (link === shownImage) return;
    shownImage = link;
    preview.replaceChildren();
    if (!link) return;
    const img = document.createElement("img");
    img.alt = t.custom.preview;
    img.addEventListener("error", () => { if (link === shownImage) status.textContent = t.custom.broken; }, { once: true });
    setCharacterImage(img, link, name.value);
    preview.append(img);
}

function render(): void {
    const link = image.value.trim();
    const badName = name.value.includes("$");
    const badLink = link !== "" && !isImgurImage(link);
    const ready = name.value.trim() !== "" && !badName && link !== "" && !badLink;

    status.textContent = badName ? t.custom.dollar : badLink ? t.custom.link : ready ? "" : t.custom.incomplete;
    output.value = ready ? buildAddCustom({ name: name.value, gender: gender.value, roulette: roulette.value, image: link }) : "";
    copy.disabled = !ready;
    copy.textContent = t.custom.copy;
    showImage(badLink ? "" : link);
}

form.addEventListener("input", render);
form.addEventListener("submit", (e) => e.preventDefault());

copy.addEventListener("click", async () => {
    try {
        await navigator.clipboard.writeText(output.value);
        copy.textContent = t.custom.copied;
    } catch {
        output.select();
        copy.textContent = document.execCommand("copy") ? t.custom.copied : t.custom.copyFailed;
    }
});

mountSideMenu(document.getElementById("side-menu"));
render();
