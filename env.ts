import DatabaseConfig from "./models/database/databaseConfig";

export const error = {
    indexedDBNotSupported: "Su navegador no soporta una versión estable de indexedDB. Las características de la app no estarán disponibles."
}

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

