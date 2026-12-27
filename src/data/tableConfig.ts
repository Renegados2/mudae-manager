import DBIndex from "./dbIndex.js";

export default interface TableConfig {
    name: string;
    keyPath: string;
    autoIncrement?: boolean;
    indexes?: DBIndex[];
}