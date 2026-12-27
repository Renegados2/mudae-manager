import Character from "./character.js";
import Group from "./group.js";

export type DashboardItem = (Character & { type: "character"; collectionId?: number }) | Group;
export default DashboardItem;
