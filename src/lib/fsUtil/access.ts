import { accessSync, constants, existsSync } from "fs";
import { dirname } from "path";


//test rwx permissions, returns string array
type perm = "r" | "w" | "x";
export function GetPerms(path:string): perm[] {
    let perms:perm[] = [];
    try {accessSync(path, constants.R_OK); perms.push('r')} catch (e) {};
    try {accessSync(path, constants.W_OK); perms.push('w')} catch (e) {};
    try {accessSync(path, constants.X_OK); perms.push('x')} catch (e) {};
    return perms;
}


//contains function
export function Contains(array:any[], subarray:any[]): boolean {
    return subarray.every(element => {return array.includes(element)});
}


//find nearest existant parent
export function FindClosestParent(path:string): string {
    if(existsSync(path)) {
        return path;
    } else {
        return FindClosestParent(dirname(path));
    }
}