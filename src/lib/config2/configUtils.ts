import { Log } from "../util/debug";
import { rom } from "../../main";
import { dirname, join } from "path";
import { execSync } from "child_process";
import { existsSync, mkdirSync, writeFileSync } from "fs";
import { GetPerms, Contains, FindClosestParent } from "../fsUtil/access";


//export consts
export const ConfigPath:string = '/etc/halogen/halogen.conf';


//check if config file exists
export function ConfigFileExists(): boolean {
    return existsSync(ConfigPath);
}


//create configuration path and directory
export function CreateConfig(callback:Function): void {
    Log(`I`, true, `Dropping default configuration in "${ConfigPath}"`);
    if(Contains(GetPerms(FindClosestParent(ConfigPath)), ['r', 'w'])) {
        mkdirSync(dirname(ConfigPath), {'recursive':true});
        rom.readFile("src/assets/defaults/config/halogen.conf", (err:any, file:Buffer): void => {
            writeFileSync(join(dirname(ConfigPath), "halogen.conf"), file);
            callback();
        })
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