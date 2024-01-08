/**
 * server http core module
 * This module:
 *  Handles the creation of the http server
 *  Applies SSL / TLS rules from configuration
 *  Applies other base http options (anything in node's http opts)
 *  Handles config-level redirects (eg: http ==> https, NOT internal forwarding)
 * 
 * Next module in pipeline should be the rate limiter
 */

import { Log } from "../util/debug";
import { HalogenConfig } from "../config2/halogenConfig";


/**
 * Initializes the halogen server
 * @param config - the server configuration object
 * @param targetServer - the server to start (must exist as server object in config)
 */
export function CreateHalogenServer(config:HalogenConfig, targetServer:string): void {
    Log(`I`, false, `Attempt to start server`, {'file':config.logging.serverlog})
}