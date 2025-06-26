import { existsSync } from "fs";
import { join } from "path";
import { ConfigPath, EditFile } from "../config2/configUtils";
import { HalogenConfig } from "../config2/halogenConfig";
import { Log } from "./debug";


export function EditConfig(config:HalogenConfig, server?:string, site?:string): void {
    /**
     * make sure target site and server are defined
     * if not, edit server config
     */
    if(!server || !site) {
        EditFile(ConfigPath);
    } else {
        /**
         * Make sure server exists
         */
        if(!config.servers[server]) {
            Log(`E`, false, `No server defined with name "${server}"`);
            process.exit(1);
        } else {
            /**
             * Make sure server has a root
             */
            if(config.servers[server].root === "none") {
                Log(`E`, false, `Server "${server}" has no root path`);
                process.exit(1);
            } else {
                /**
                 * Make sure site config exists
                 */
                if(!existsSync(join(config.servers[server].root, "www", site))) {
                    Log(`E`, false, `Site "${site}" does not exist in server "${server}"`);
                    process.exit(1);
                } else {
                    /**
                     * Site can be edited
                     */
                    EditFile(join(config.servers[server].root, "www", site, "site.conf"));
                }
            }
        }
    }
}