import DatabaseConfig from "./data/databaseConfig.js";

export const database: DatabaseConfig = {
    name: "MudaeManager",
    tables: [
        {
            name: "DashboardItems",
            keyPath: "id",
            autoIncrement: true,
            indexes: [
                {
                    alias: "by_position",
                    field: "position"
                },
                {
                    alias: "by_name",
                    field: "name"
                }
            ]
        }
    ]
};

export const debug = false

