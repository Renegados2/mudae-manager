import Group from "../../../models/group";

export interface GroupDAO {
    save(group: Group): Promise<number>;
    getAll(): Promise<Group[]>;
    getById(id: number): Promise<Group | null>;
}