import DBIndex from "./dbIndex";

export default interface TableConfig {
    name: string;
    keyPath: string;
    autoIncrement?: boolean;
    indexes?: DBIndex[];
}