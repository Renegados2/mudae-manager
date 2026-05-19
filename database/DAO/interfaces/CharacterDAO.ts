import RawCharacter from "../../../models/rawCharacter";
import Character from "../../../models/character";

export interface CharacterDAO {
    saveBulk(characters: RawCharacter[]): Promise<void>;
    getAll(): Promise<Character[]>;
    getById(id: number): Promise<Character | null>;
}