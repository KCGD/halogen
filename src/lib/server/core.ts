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
import { Server } from "../config2/halogenConfig";
import { AccessLog, ServerLog } from "../workers/workerlogopts";
import IPC from "../ipc/ipc";
import { Http2ServerRequest, Http2ServerResponse, createSecureServer, createServer } from "http2";
import { readFileSync, readdirSync } from "fs";
import * as constants from 'constants';
import { Config, Routes } from "../../main";
import { Request } from "./Request";

//halogen modules
import Http2Https from './modules/HttpRedirect';
import path, { join } from "path";
import RateLimit from "./modules/RateLimit";
import ValidateUrl from "./modules/ValidateUrl";
import { SiteConfig, ValidateSiteConfig } from "../config2/siteConfig";
import { parseSync } from "../config2/parseSync";

//TESTING
import LOGTEST from "./modules/TESTLOGGER";
//TESTING

import HttpFwd from "./modules/HttpFwd";
import FileAccess from "./modules/FileAccess";
import Success from "./modules/Success";
import HSTS from "./modules/HSTS";
import MimeType from "./modules/MimeType";
import Indexing from "./modules/Indexing";
import ConvertURL from "./modules/ConvertURL";
import DefaultPagePriority from "./modules/DefaultPagePriority";
import PartialContent from "./modules/PartialContent";
import { WsProxy } from "./wsProxy";
import { HalogenModule } from "./halogenModule";
import { LogFormat } from "../util/logFormatter";

//CONSTANTS
export const RESPONSE_DATA_STREAM_NAME:string = "res";

//hostname --> server mapping
//sites is an index of all site configs in the current webroot (SERVER.root/www)
//sites can have multiple hostnames, map hostname --> site name and index sites objects by name. so hostname --> name --> site
//this lets you pull relevant info like redirects from the correct site config based on the hostname
//could also cut the middleman by doing hostname --> site, but check for redefinitions of hostname --> site links
//this is ok because each worker will only operate on one server
//needs to be calculated per-worker
export let hostnameMap:{[key:string]: SiteConfig} = {};

/**
 * Initializes the halogen server
 * @param config - the server configuration object
 * @param targetServer - the server to start (must exist as server object in config)
 */
export function CreateHalogenServer(targetServer:string): void {
    let Server:Server = Config.servers[targetServer];
    let ServerCreator = (Server.ssl === "true")? createSecureServer : createServer; //diff between ssl enabled / disabled

    let ipc = new IPC();
    ipc.bind(path.join(Routes.ipc, `worker${process.env.WORKER_NUM}.sock`));
    Log(`I`, false, `Hello from worker ${process.env.WORKER_NUM}`, ServerLog(ipc, Config.logging.serverlog.path, Server.root));

    //generate hostname map
    if(Server.root !== "none") {
        let sites:string[] = readdirSync(join(Server.root, "www"));
        for(let i = 0; i < sites.length; i++) {
            //for each site, register hostname --> site config relation
            let thisConfig:SiteConfig = ValidateSiteConfig(parseSync(join(Server.root, "www", sites[i], "site.conf")));

            //iterate hostnames if site enabled
            if(thisConfig.enabled === "true") {
                for(let ii = 0; ii < thisConfig.hostnames.length; ii++) {
                    if(!hostnameMap[thisConfig.hostnames[ii]]) {
                        hostnameMap[thisConfig.hostnames[ii]] = thisConfig;
                    } else {
                        //warn of redefenition of hostname
                        Log(`W`, false, `Hostname ${thisConfig.hostnames[ii]} is defined multiple times. This will lead to unexpected behavior.`);
                        hostnameMap[thisConfig.hostnames[ii]] = thisConfig;
                    }
                }
            }
        }
    }
    

    //define security settings
    //no tls1_3 option - no constant found SSL_OP_NO_TLSv1_3
    let sec = {
        tlsv1: (Server.security?.TLS?.["1.0"] === "false")? constants.SSL_OP_NO_TLSv1 : 0,
        tlsv1_1: (Server.security?.TLS?.["1.1"] === "false")? constants.SSL_OP_NO_TLSv1_1 : 0,
        tlsv1_2: (Server.security?.TLS?.["1.2"] === "false")? constants.SSL_OP_NO_TLSv1_2 : 0,
        ssl2_0: (Server.security?.SSL?.["2.0"] === "false")? constants.SSL_OP_NO_SSLv2 : 0,
        ssl3_0: (Server.security?.SSL?.["3.0"] === "false")? constants.SSL_OP_NO_SSLv3 : 0
    }

    //define server settings
    let serverSettings = {
        path: (Server.root)? Server.root : undefined,
        key: (Server.ssl && Server.ssl_config?.key)? readFileSync(Server.ssl_config?.key) : undefined,
        cert: (Server.ssl && Server.ssl_config?.cert)? readFileSync(Server.ssl_config?.cert) : undefined,
        ca: (Server.ssl && Server.ssl_config?.ca)? readFileSync(Server.ssl_config?.ca) : undefined,
        allowHTTP1: (Server.allowHttp1 === "true"),
        ciphers: (Server.security?.useCipherList && Server.security.ciphers) ? Server.security.ciphers.join(":") : undefined,
        honorCipherOrder: (Server.security?.useCipherList && Server.security.ciphers) ? true : false,
        secureOptions: sec.tlsv1 | sec.tlsv1_1 | sec.tlsv1_2 | sec.ssl2_0 | sec.ssl3_0
    }

    //establish pipeline
    //FOWARDING / DEFFERAL
    //security / defense

    //TESTING AREA
    LOGTEST.setNext(Http2Https);
    Http2Https.setNext(RateLimit);
    //TESTING AREA

    RateLimit.setNext(ValidateUrl);
    ValidateUrl.setNext(HttpFwd);

    //forwarding
    HttpFwd.setNext(ConvertURL);

    //convert url out of url form
    ConvertURL.setNext(FileAccess);

    //LOCAL FILES
    FileAccess.setNext(HSTS);

    //HSTS
    HSTS.setNext(MimeType);

    //TESTING - Mimes
    MimeType.setNext(Indexing);

    //Indexing
    Indexing.setNext(DefaultPagePriority);

    //Default page
    DefaultPagePriority.setNext(PartialContent);

    //Partial content
    PartialContent.setNext(Success);


    //initialize the server
    /**
     * PROBLEM - FIXME
     * ServerCreator no longer accepts serverSettings? recent change in http2 lib maybe. Prevents build.
     */
    const HTTP_SERVER = ServerCreator(serverSettings, (req, res) => {
        HttpRequestHandler(req, res, Server, LOGTEST);
    }).listen(Server.workerport);


    //set up websocket forwarding
    WsProxy(HTTP_SERVER, Server);
}


//begin http request pipeline
function HttpRequestHandler(req:Http2ServerRequest, res:Http2ServerResponse, Server:Server, pipelineStart:HalogenModule) {
    let testipc = new IPC();
    testipc.bind(path.join(Routes.ipc, `worker${process.env.WORKER_NUM}.sock`));
    req.url = decodeURIComponent(req.url);

    /**
     * DEFINE REQUEST AND SET LOGGING FUNCTION
     */
    let request = new Request(req, res, Server, (info): void => {
        //Logging callback
        Log(`I`, false, LogFormat(Config.logging.accesslog.format, info), AccessLog(testipc, Config.logging.accesslog.path, Server.root))
    });
    
    /*******************
            ISSUE
    *******************/
   //Request pipeline might be being re-defined every request. LOTS of overhead.

    //set site config if applicable
    if(request.req.headers[':authority']) {
        request.setSite(hostnameMap[request.req.headers[':authority']]);
    }

    pipelineStart.run(request);
}


//temporary handlers for error pages
export function TEMP_Serve404(request:Request): void {
    request.res.writeHead(404);
    request.res.end(`Error 404: No file exists at "${request.req.url}"`);
}

export function TEMP_Serve401(request:Request): void {
    request.res.writeHead(401);
    request.res.end(`Error 401: Not allowed to access resource at "${request.req.url}"`);
}