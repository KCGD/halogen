import { Log } from "../util/debug";
import { Routes, rom } from "../../main";
import { dirname, join } from "path";
import { Server } from "../config2/halogenConfig";
import { accessSync, constants, copyFileSync, existsSync, mkdirSync } from "fs";
import { Async } from "../async/async";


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


/**
 * Contains - see if one array is contained in another array
 * @param array an array to search 
 * @param subarray an array to search with
 * @returns a boolean
 */
export function Contains(array:any[], subarray:any[]): boolean {
    return subarray.every(element => {return array.includes(element)});
}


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


/**
 * WebrootSetup sets up the files / structures required for a server instance given the server's config object (from main config)
 * @param server 
 * @returns a boolean indicating success / failure
 */
export function WebrootSetup(server:Server, callback:Function): void {
    if(Contains(GetPerms(FindClosestParent(server.root)), ['r', 'w'])) {
        //create directories
        Log(`I`, false, `Creating server in "${server.root}"`);
        mkdirSync(server.root, {'recursive':true});
        mkdirSync(join(server.root, "ssl"));
        mkdirSync(join(server.root, "log"));
        mkdirSync(join(server.root, "www"));
        //default site
        mkdirSync(join(server.root, "www", "default"));
        mkdirSync(join(server.root, "www", "default", "root"));
        mkdirSync(join(server.root, "www", "default", "root", "shared"));

        //setup sync for the async copyFile events
        let sync = new Async();

        //setup dummy ssl
        sync.add(rom.copyFile("src/assets/dummyssl/dummy-cert.crt", join(server.root, "ssl", "dummy-cert.crt"), () => {sync.resolve()}));
        sync.add(rom.copyFile("src/assets/dummyssl/dummy-key.key", join(server.root, "ssl", "dummy-key.key"), () => {sync.resolve()}));
        sync.add(rom.copyFile("src/assets/dummyssl/dummy-ca.pem", join(server.root, "ssl", "dummy-ca.pem"), () => {sync.resolve()}));

        //setup default site
        sync.add(rom.copyFile("src/assets/defaults/www/default.conf", join(server.root, "www", "default", "site.conf"), () => {sync.resolve()}));
        sync.add(rom.copyFile("src/defaults/www/root/index.html", join(server.root, "www", "default", "root", "index.html"), () => {sync.resolve()}));
        
        sync.setCallback(function() {
            callback(true);
        })
    } else {
        Log(`E`, false, `Could not create server in "${server.root}" (Permission denied)`);
        callback(false);
    }
}