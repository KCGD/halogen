import { dirname, join } from "path";
import { Log } from "../util/debug";
import { homedir } from "os";
import { Routes } from "../../main";
import { copyFileSync, existsSync, mkdirSync } from "fs";
import { execSync } from "child_process";
import { GetPerms, Contains, FindClosestParent } from "../fsUtil/access";


//export consts
export const ConfigPath:string = '/etc/halogen/halogen.conf';


//check if config file exists
export function ConfigFileExists(): boolean {
    return existsSync(ConfigPath);
}


//create configuration path and directory
export function CreateConfig(): void {
    Log(`I`, true, `Dropping default configuration in "${ConfigPath}"`);
    if(Contains(GetPerms(FindClosestParent(ConfigPath)), ['r', 'w'])) {
        mkdirSync(dirname(ConfigPath), {'recursive':true});
        copyFileSync(join(Routes.snapshot, "assets/defaults/config/halogen.conf"), join(dirname(ConfigPath), "halogen.conf"));
        return;
    } else {
        Log(`E`, false, `Cannot create config (Insufficient permissions for "${dirname(ConfigPath)}")`);
        process.exit(1);
    }
}


/**
 * EditFile opens a file in nano (via stdio)
 * @param path path to the file to edit
 */
export function EditFile(path:string): void {
    if(Contains(GetPerms(path), ['r', 'w'])) {
        execSync(`nano "${path}"`, {'stdio':"inherit"});
    } else {
        Log(`E`, false, `Could not access "${path}" (Not permitted).`);
        process.exit(1);
    }
}