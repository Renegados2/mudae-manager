export default interface DBIndex {
    alias: string;
    field: string | string[];
    unique?: boolean; 
}