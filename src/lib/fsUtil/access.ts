import { accessSync, constants, existsSync } from "fs";
import { dirname } from "path";


//test rwx permissions, returns string array
type perm = "r" | "w" | "x";

/**
 * GetPerms - gets permissions of a file
 * @param path a file path
 * @returns list of permissions on the file as an array of type perm | perm[];
 */
export function GetPerms(path:string): perm[] {
    let perms:perm[] = [];
    try {accessSync(path, constants.R_OK); perms.push('r')} catch (e) {};
    try {accessSync(path, constants.W_OK); perms.push('w')} catch (e) {};
    try {accessSync(path, constants.X_OK); perms.push('x')} catch (e) {};
    return perms;
}


//contains function
/**
 * Contains - see if one array is contained in another array
 * @param array an array to search 
 * @param subarray an array to search with
 * @returns a boolean
 */
export function Contains(array:any[], subarray:any[]): boolean {
    return subarray.every(element => {return array.includes(element)});
}


//find nearest existant parent
/**
 * FindClosestParent
 * @param path file path
 * @returns file path (as string) representing the nearest existing directory in the hierarchy
 */
export function FindClosestParent(path:string): string {
    if(existsSync(path)) {
        return path;
    } else {
        return FindClosestParent(dirname(path));
    }
}