import { dirname, join } from "path";
import { Log } from "../util/debug";
import { homedir } from "os";
import { Routes } from "../../main";
import { copyFileSync, existsSync, mkdirSync } from "fs";
import { execSync } from "child_process";


//export consts
export const ConfigPath:string = join(homedir(), "./.config/halogen-server/halogen.conf");


//check if config file exists
export function ConfigFileExists(): boolean {
    return existsSync(ConfigPath);
}


//create configuration path and directory
export function CreateConfig(): void {
    Log(`I`, true, `Dropping default configuration in "${ConfigPath}"`);
    mkdirSync(dirname(ConfigPath), {'recursive':true});
    copyFileSync(join(Routes.snapshot, "assets/defaults/config/halogen.conf"), join(dirname(ConfigPath), "halogen.conf"));
    return;
}


//edit file (nano in stdio)
export function EditFile(path:string): void {
    execSync(`nano "${path}"`, {'stdio':"inherit"});
}