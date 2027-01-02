export default interface Character {
    id?: number;
    name: string;
    kakera: number;
    imgUrl: string;
    position?: number;
    /** Nota privada del usuario; solo existe en esta web. Sin nota, el campo no está. */
    note?: string;
}
