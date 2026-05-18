import TableConfig from "./tableConfig";

export default interface DatabaseConfig {
    name: string;
    tables: TableConfig[];
}