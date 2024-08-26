import { existsSync, statSync } from "fs";
import { Config, ProcessArgs, processArgs } from "../../main";
import { HalogenConfig } from "../config2/halogenConfig";
import { Log } from "./debug";
import { join } from "path";
import { SiteSetup } from "../fsUtil/access";
import { EditFile } from "../config2/configUtils";
import { EditConfig } from "./EditConfig";
import { Spinlock } from "./spinlock";


export function Mksite(config:HalogenConfig): void {
    /**
     * make sure target site and server are defined
     */
    if(!ProcessArgs.targetServer || !ProcessArgs.targetSite) {
        Log(`E`, false, `Missing parameter for mksite. Use mksite <server> <site name>`);
        process.exit(1);
    } else {
        /**
         * Make sure server exists
         */
        if(!config.servers[ProcessArgs.targetServer]) {
            Log(`E`, false, `No server defined with name "${ProcessArgs.targetServer}"`);
            process.exit(1);
        } else {
            /**
             * Make sure server has a root
             */
            if(config.servers[ProcessArgs.targetServer].root === "none") {
                Log(`E`, false, `Server "${ProcessArgs.targetServer}" has no root path`);
                process.exit(1);
            } else {
                /**
                 * Make sure site config exists
                 */
                if(existsSync(join(config.servers[ProcessArgs.targetServer].root, "www", ProcessArgs.targetSite))) {
                    Log(`E`, false, `Site already exists with name "${ProcessArgs.targetSite}" in "${ProcessArgs.targetServer}"`);
                    process.exit(1);
                } else {
                    /**
                     * Site can be created
                     */
                    SiteSetup(config.servers[ProcessArgs.targetServer], ProcessArgs.targetSite, (ok:boolean): void => {
                        if(!ok) {
                            Log(`E`, false, `Failed to create site "${ProcessArgs.targetSite}" in "${ProcessArgs.targetServer}"`);
                            process.exit(1);
                        } else {
                            if(!ProcessArgs.skipEdit) {
                                /**
                                 * ProcessArgs loses context in ts compiler in the SiteSetup callback
                                 * target[Site/Server] are verified earlier in this module
                                 */
                                let waitTillFileEditable = new Spinlock(
                                    //@ts-ignore
                                    (): boolean => {return statSync(join(config.servers[ProcessArgs.targetServer].root, "www", ProcessArgs.targetSite, "site.conf")).size > 0},
                                    () => {EditConfig(Config, ProcessArgs)},
                                    200
                                )
                            }
                            Log(`I`, false, `Created site "${ProcessArgs.targetSite}" in "${ProcessArgs.targetServer}"`);
                        }
                    });
                }
            }
        }
    }
}


/**
 * List sites per server
 */
export function ListSites(config:HalogenConfig): void {
        /**
     * make sure target site and server are defined
     */
    if(!ProcessArgs.targetServer) {
        Log(`E`, false, `Missing parameter for site list. Use mksite <server> <site name>`);
        process.exit(1);
    } else {
        /**
         * Make sure server exists
         */
        if(!config.servers[ProcessArgs.targetServer]) {
            Log(`E`, false, `No server defined with name "${ProcessArgs.targetServer}"`);
            process.exit(1);
        } else {
            /**
             * Make sure server has a root
             */
            if(config.servers[ProcessArgs.targetServer].root === "none") {
                Log(`E`, false, `Server "${ProcessArgs.targetServer}" has no root path`);
                process.exit(1);
            } else {

            }
        }
    }
}