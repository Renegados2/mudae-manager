import DashboardItem from "../../../models/dashboardItem";

export interface DashboardDAO {
    getAll(): Promise<DashboardItem[]>;
    saveBulk(items: DashboardItem[]): Promise<void>;
    save(item: DashboardItem): Promise<number>;
    delete(id: number): Promise<void>;
    getById(id: number): Promise<DashboardItem | null>;
    changePosition(id: number, newPos: number): Promise<void>;
    changePositionInGroup(groupId: number, characterId: number, newPos: number): Promise<void>;
    getByName(name: string): Promise<DashboardItem | null>;
    addCharacterToGroup(characterId: number, groupId: number): Promise<void>;
    removeCharacterFromGroup(characterId: number, groupId: number): Promise<void>;
    createGroup(name: string): Promise<number>;
    deleteGroup(id: number): Promise<void>;
}
