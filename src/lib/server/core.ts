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
import { HalogenConfig, Server } from "../config2/halogenConfig";
import { ServerLogWorker } from "../workers/workerlogopts";
import IPC from "../ipc/ipc";
import { Http2ServerRequest, Http2ServerResponse, createSecureServer, createServer } from "http2";
import { readFileSync } from "fs";


/**
 * Initializes the halogen server
 * @param config - the server configuration object
 * @param targetServer - the server to start (must exist as server object in config)
 */
export function CreateHalogenServer(Config:HalogenConfig, targetServer:string, ipc:IPC): void {
    Log(`I`, false, `Attempt to start server`, ServerLogWorker(ipc, Config.logging.serverlog));
    let Server:Server = Config.servers[targetServer];
    let ServerCreator = (Server.ssl === "true")? createSecureServer : createServer; //diff between ssl enabled / disabled

    //define server settings
    let serverSettings = {
        path: (Server.root)? Server.root : undefined,
        key: (Server.ssl && Server.ssl_config?.key)? readFileSync(Server.ssl_config?.key) : undefined,
        cert: (Server.ssl && Server.ssl_config?.cert)? readFileSync(Server.ssl_config?.cert) : undefined,
        ca: (Server.ssl && Server.ssl_config?.ca)? readFileSync(Server.ssl_config?.ca) : undefined,
        allowHTTP1: (Server.allowHttp1 === "true")
    }

    //initialize the server
    ServerCreator(serverSettings, (req, res) => {
        HttpRequestHandler(req, res);
    }).listen(Server.workerport);
}


//begin http request pipeline
function HttpRequestHandler(req:Http2ServerRequest, res:Http2ServerResponse) {
    res.writeHead(200);
    res.end("yippeee");
}