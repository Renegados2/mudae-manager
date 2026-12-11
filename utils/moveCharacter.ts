import { DashboardDAO } from "../database/DAO/interfaces/DashboardDAO";

/**
 * Mueve un personaje entre el dashboard global (`null`) y las categorías.
 * Es lo que hacen tanto soltarlo sobre un canal de la barra lateral como la tecla `M`.
 */
export async function moveCharacter(
    dao: DashboardDAO,
    characterId: number,
    fromGroupId: number | null,
    toGroupId: number | null
): Promise<void> {
    if (fromGroupId === toGroupId) return;
    if (fromGroupId !== null) await dao.removeCharacterFromGroup(characterId, fromGroupId);
    if (toGroupId !== null) await dao.addCharacterToGroup(characterId, toGroupId);
}
