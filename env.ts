import DatabaseConfig from "./models/database/databaseConfig";

export const error = {
    indexedDBNotSupported: "Su navegador no soporta una versión estable de indexedDB. Las características de la app no estarán disponibles."
}

export const database: DatabaseConfig = {
    name: "MudaeManager",
    tables: [
        {
            name: "Group",
            keyPath: "id",
            indexes: [
                {
                    alias: "by_global_position",
                    field: "global_position"
                }
            ]
        },
        {
            name: "Character",
            keyPath: "id",
            autoIncrement: true,
            indexes: [
                {
                    alias: "by_global_position",
                    field: "global_position"
                },
                {
                    alias: "by_group_and_position",
                    field: ['group_id', 'group_position']
                }
            ]
        }
    ]
};

export const debug = true

