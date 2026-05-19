export default interface Character {
    id?: number; 
    name: string;
    kakera: number;
    imageBlob: Blob;
    group_id: number | null ;
    global_position: number | null;
    group_position: number | null;
}

