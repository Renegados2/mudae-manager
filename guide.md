# interfaces

export interface Character {
    id: number;
    name: string;
    kakera: number;
    imgUrl: string;
    position: number;
}

export interface Group {
    name: string;
    position: number;
    type: "group";
    characters: Character[];
}

// Este es el tipo mágico: un elemento de tu lista puede ser un Personaje O un Grupo
export type DashboardItem = (Character & { type: "character" }) | Group;

delete the old interfaces, make sure that the id is optional, as the position this one will be added before saving the character 
make sure you re-do the DAO (Data access objects) so they sync with the new types and database, also make sure to follow the db structure on example.json
