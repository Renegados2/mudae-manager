import Character from "./character";

export default interface Group {
    id?: number;
    name: string;
    position?: number;
    type: "group";
    characters: Character[];
}
