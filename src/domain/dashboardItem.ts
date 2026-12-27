import Character from "./character.js";
import Group from "./group.js";

export type DashboardItem = (Character & { type: "character" }) | Group;
export default DashboardItem;
