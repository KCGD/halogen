/* 
    This module handles config operaitons:
    *   Checking for config file existance
    *   Creating / loading config files
*/

import { copyFileSync, existsSync, mkdirSync, readdirSync } from "fs";
import { cpus, homedir } from "os";
import { dirname, join } from "path";
import { Log } from "../util/debug";
import { Routes } from "../../main";
import { parseSync } from "./configParserSync";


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
    copyFileSync(join(Routes.snapshot, "assets/defaults/config/halogen.conf.defaults.json"), join(dirname(ConfigPath), "halogen.conf.defaults.json"));
    return;
}


//load config from directory
export function LoadConfig(confpath:string, defaultpath:string): HalogenConfig {
    let parsed:HalogenConfig = parseSync(confpath, defaultpath) as HalogenConfig;
    if (parsed.threads.toString() === "-1") {
        parsed.threads = cpus().length;
    }
    return parsed;
}


//export halogen config structure
export interface HalogenConfig {
    HALOGEN_PATH:string,
    WEBROOT:string,
    temporaryPath:string,
    initSystem:string,
    secureServer:boolean,
    insecureServer:boolean,
    securePort:number|null,
    insecurePort:number,
    handleInsecureConnections:string,
    useHttp2:boolean,
    allowHttp1:boolean,
    serverSignature:string|null,
    threads:number,
    SSL_CERT:string|null,
    SSL_KEY:string|null,
    SSL_CA:string|null,
    disableTlsV1:boolean,
    disableTlsV1_1:boolean,
    logPath:string,
    logLevel:string,
    logDumpFrequency:number,
    logDebugging:boolean,
    accessRules:accessRule[]
}

//export accessrule
export class accessRule {
    host: string;
    path: string;
    policy: string;

    constructor (host:string, path:string, policy:string) {
        this.host = host;
        this.path = path;
        this.policy = policy;
    }
}