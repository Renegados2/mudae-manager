import Character from "./character.js";

export default interface Group {
    id?: number;
    /** Colección a la que pertenece; la pone el almacén al guardar. */
    collectionId?: number;
    name: string;
    position?: number;
    type: "group";
    characters: Character[];
}
