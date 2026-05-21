import Character from "./character";
import Group from "./group";

export type DashboardItem = (Character & { type: "character" }) | Group;
export default DashboardItem;
