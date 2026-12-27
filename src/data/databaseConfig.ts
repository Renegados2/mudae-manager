import TableConfig from "./tableConfig.js";

export default interface DatabaseConfig {
    name: string;
    tables: TableConfig[];
}