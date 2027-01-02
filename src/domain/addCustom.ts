// Comando de Mudae para crear un personaje propio del servidor (solo moderadores):
// $addcustom nombre$género$ruleta$enlace de Imgur

export interface CustomCharacter {
    name: string;
    gender: string; // "f" | "m" | "fm"
    roulette: string; // "animanga" | "game" | "both"
    image: string;
}

/** Enlace directo a una imagen de Imgur; Mudae no acepta álbumes ni la página de la imagen. */
export function isImgurImage(link: string): boolean {
    return /^https:\/\/i\.imgur\.com\/[a-z0-9]+\.(png|jpe?g|gif|webp)$/i.test(link.trim());
}

export function buildAddCustom({ name, gender, roulette, image }: CustomCharacter): string {
    return `$addcustom ${name.trim()}$${gender}$${roulette}$${image.trim()}`;
}
