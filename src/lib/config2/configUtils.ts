import { execSync } from "child_process";
import { existsSync, mkdirSync, writeFileSync } from "fs";
import { dirname, join } from "path";
import { Config, ProcessArgs, rom } from "../../main";
import { Contains, FindClosestParent, GetPerms } from "../fsUtil/access";
import { Log } from "../util/debug";
import { RequestRoot } from "../util/suCommand";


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
    // default editor if none specified
    // chill out vim freaks, people are here to configure their server, not their text editor.
    let editor = "nano";
    
    if(!Config.halogen.defaultEditor) {
        Log(`E`, false, `No default editor found in halogen.conf. Defaulting to nano.`);
    } else {
        editor = Config.halogen.defaultEditor;
    }

    // specified editor
    if(ProcessArgs.specify_editor) {
        editor = ProcessArgs.specify_editor;
    }

    if(Contains(GetPerms(path), ['r', 'w'])) {
        execSync(`${editor} "${path}"`, {'stdio':"inherit"});
    } else {
        Log(`I`, false, `This action requires elevated permissions`);

        try {
            RequestRoot();
            process.exit(0);
        } catch (e) {
            Log(`E`, false, `Encountered errors when running elevated command`);
            console.log(e);
            process.exit(1);
        }
    }
}