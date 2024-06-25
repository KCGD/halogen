import { join } from "path";
import { ProcessArgs, processArgs } from "../main";
import { HalogenConfig } from "./config2/halogenConfig";
import { Log } from "./util/debug";
import { EditFile } from "./config2/configUtils";
import { existsSync } from "fs";


export function EditConfig(config:HalogenConfig, args:processArgs): void {
    /**
     * make sure target site and server are defined
     */
    if(!ProcessArgs.targetServer || !ProcessArgs.targetSite) {
        Log(`E`, false, `Missing parameter for edconfig. Use edconfig <server> <site>`);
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
                if(!existsSync(join(config.servers[ProcessArgs.targetServer].root, "www", ProcessArgs.targetSite))) {
                    Log(`E`, false, `Site "${ProcessArgs.targetSite}" does not exist in server "${ProcessArgs.targetServer}"`);
                    process.exit(1);
                } else {
                    /**
                     * Site can be edited
                     */
                    EditFile(join(config.servers[ProcessArgs.targetServer].root, "www", ProcessArgs.targetSite, "site.conf"));
                }
            }
        }
    }
}