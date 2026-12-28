export const debug = false

/** En `false`, la web no pide ninguna imagen de personaje y enseña un dibujo con su inicial. Los enlaces se conservan. Con `true`, se prueba en `/?no-images`. */
export const characterImages: boolean = false

/** Imágenes retiradas a petición de su dueño: un trozo del enlace original basta, con su extensión (`"mudae.net/uploads/123/abc.png"`), o el dominio entero. */
export const removedImages: string[] = []

/** Contacto público para pedir la retirada de una imagen. */
export const contactEmail = "contact@renega2.com"
