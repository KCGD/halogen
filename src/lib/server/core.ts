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

import * as constants from 'constants';
import { readFileSync, readdirSync } from "fs";
import { Http2SecureServer, Http2ServerRequest, Http2ServerResponse, SecureServerOptions, createSecureServer } from "http2";
import { Config } from "../../main";
import { Server } from "../config2/halogenConfig";
import IPC from "../ipc/forkedIpc";
import { Log } from "../util/debug";
import { AccessLog, ServerLog } from "../workers/workerlogopts";
import { ExplicitHeaders, Request } from "./Request";

//halogen modules
import { join } from "path";
import { parseSync } from "../config2/parseSync";
import { SiteConfig, ValidateSiteConfig } from "../config2/siteConfig";
import Http2Https from './modules/HttpRedirect';
import RateLimit from "./modules/RateLimit";
import ValidateUrl from "./modules/ValidateUrl";

import { Agent as HttpAgent, Server as HttpServer, IncomingMessage, ServerResponse, createServer } from "http";
import { Agent as HttpsAgent } from "https";
import { LogFormat } from "../util/logFormatter";
import { HalogenModule } from "./halogenModule";
import ConvertURL from "./modules/ConvertURL";
import DefaultPagePriority from "./modules/DefaultPagePriority";
import FileAccess from "./modules/FileAccess";
import HSTS from "./modules/HSTS";
import HttpFwd from "./modules/HttpFwd";
import Indexing from "./modules/Indexing";
import MimeType from "./modules/MimeType";
import PartialContent from "./modules/PartialContent";
import SanitizeURL from "./modules/SanitizeURL";
import Success from "./modules/Success";
import { WsProxy } from "./wsProxy";
import RelativePathProtect from './modules/RelativePathProtections';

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
    ipc.check();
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
    let serverSettings: SecureServerOptions = {
        key: (Server.ssl && Server.ssl_config?.key)? readFileSync(Server.ssl_config?.key) : undefined,
        cert: (Server.ssl && Server.ssl_config?.cert)? readFileSync(Server.ssl_config?.cert) : undefined,
        ca: (Server.ssl && Server.ssl_config?.ca)? readFileSync(Server.ssl_config?.ca) : undefined,
        allowHTTP1: (Server.allowHttp1 === "true"),
        ciphers: (Server.security?.useCipherList && Server.security.ciphers) ? Server.security.ciphers.join(":") : undefined,
        honorCipherOrder: (Server.security?.useCipherList && Server.security.ciphers) ? true : false,
        secureOptions: sec.tlsv1 | sec.tlsv1_1 | sec.tlsv1_2 | sec.ssl2_0 | sec.ssl3_0,
        "keepAlive": true,
        settings: { initialWindowSize: 12 * 1024 * 1024} 
    }

    /**
     * Establish pipeline
     */

    //Logged
    Http2Https.setNext(RateLimit);
    //TESTING AREA

    //Logged
    RateLimit.setNext(ValidateUrl);

    //Logged
    ValidateUrl.setNext(HSTS);

    //HSTS
    //Logging not needed
    HSTS.setNext(RelativePathProtect);

    // Relative path protections
    RelativePathProtect.setNext(HttpFwd);

    //forwarding
    //Logged
    HttpFwd.setNext(ConvertURL);

    //convert url out of url form
    //Logging not needed
    ConvertURL.setNext(SanitizeURL);

    //sanitize url components (XSS Prevention)
    //Logging not needed
    SanitizeURL.setNext(FileAccess);

    //LOCAL FILES
    //Logged
    FileAccess.setNext(MimeType);

    //TESTING - Mimes
    //Logging not needed
    MimeType.setNext(Indexing);

    //Indexing
    //Logged - Reveiw for resbytes
    Indexing.setNext(DefaultPagePriority);

    //Default page
    //No logging needed
    DefaultPagePriority.setNext(PartialContent);

    //Partial content
    PartialContent.setNext(Success);


    //initialize the server
    /**
     * PROBLEM - FIXME
     * ServerCreator no longer accepts serverSettings? recent change in http2 lib maybe. Prevents build.
     */

    let HTTP_SERVER: HttpServer | Http2SecureServer;
    let GLOBAL_HTTP_AGENT: HttpAgent | HttpsAgent;

    if(Server.ssl === "true") {
        HTTP_SERVER = createSecureServer(serverSettings, (req, res): void => {
            HttpRequestHandler(req, res, Server, Http2Https, GLOBAL_HTTP_AGENT);
        })

        // TODO: Un-hardcode this
        HTTP_SERVER.on("session", (session) => {
            // set window size (prevents performance degredation bug)
            session.setLocalWindowSize(12*1024*1024);
        })
    } else {
        HTTP_SERVER = createServer({"keepAlive": true}, (req, res): void => {
            HttpRequestHandler(req, res, Server, Http2Https, GLOBAL_HTTP_AGENT);
        })
    }

    //set up listener
    HTTP_SERVER.listen(Server.workerport);

    //set up websocket forwarding
    WsProxy(HTTP_SERVER, Server);

    // set up to recieve kill signals
    process.on("message", (message) => {
        if(message === "SIGTERM") {
            Log(`I`, false, `Recieved kill singnal. Closing servers.`, ServerLog(ipc, Config.logging.serverlog.path, Server.root));
            HTTP_SERVER.close();
            process.exit(0);
        }
    })

    process.on("SIGINT", () => {
        // main handles sigint and closes workers.
        // have this listener here so workers do not close automatically.
    })
    process.on("SIGTERM", () => {});
}


//begin http request pipeline
function HttpRequestHandler(req: Http2ServerRequest | IncomingMessage, res: Http2ServerResponse | ServerResponse<IncomingMessage>, Server:Server, pipelineStart:HalogenModule, agent: HttpAgent | HttpsAgent) {
    let testipc = new IPC();
    testipc.check();

    let explicitHeaders: ExplicitHeaders = {} as ExplicitHeaders;
    /**
     * Define url explicit header
     */
    let pathheader: string | string[] | undefined = req.headers[":path"];
    let url:string | undefined;
    if(Array.isArray(pathheader)) {
        console.warn(`WARN: Request :path header is an array. (Request class constructor).`);
    }
    url = req.url ?? (Array.isArray(pathheader)? pathheader[0] : pathheader);
    url = (url)? decodeURIComponent(url) : undefined;

    //throw 400 if url still undefined
    if(url) { 
        explicitHeaders.url = url;
    } else {
        res.writeHead(400);
        res.end("Error 400 / Bad request");
        return;
    }

    /** define pathname */
    // Reveiw splitting method. There is likely a cleaner way to do this
    try {
        // case for root
        /**
         * WARN: HARDCODED DELIMITER
         */
        if(explicitHeaders.url.trim() === "/") {
            explicitHeaders.pathname = "/";
        } else {
            explicitHeaders.pathname = explicitHeaders.url.split("?")[0];
        }
    } catch (e) {
        res.writeHead(400);
        res.end("bad request");
        console.log(e);
        return;
    }

    /**
     * Define ip explicit header
     */
    explicitHeaders.ip = req.socket.remoteAddress;

    /**
     * Define useragent explicit header
     */
    explicitHeaders.useragent  = req.headers["user-agent"];

    /**
     * Define host explicit header
     */
    let host:string | string[] | undefined = req.headers["host"] ?? req.headers[":authority"];
    if(Array.isArray(host)) {
        console.warn(`WARN: Host header is an array.`);
        explicitHeaders.host = host[0];
    } else {
        explicitHeaders.host = host;
    }
    
    /**
     * Define scheme explicit header
     */
    let scheme:string;
    if(req.headers[":scheme"]) {
        scheme = (Array.isArray(req.headers[":scheme"]))? req.headers[":scheme"][0] : req.headers[":scheme"];
    } else {
        if(Server.ssl === "true") {
            scheme = (req.headers.upgrade)? "wss" : "https";
        } else {
            scheme = (req.headers.upgrade)? "ws" : "http";
        }
    }
    explicitHeaders.scheme = scheme;

    /**
     * DEFINE REQUEST AND SET LOGGING FUNCTION
     */
    let request = new Request(explicitHeaders, req, res, Server, (info): void => {
        //Logging callback
        Log(`I`, false, LogFormat(Config.logging.accesslog.format, info), AccessLog(testipc, Config.logging.accesslog.path, Server.root))
    });
    
    /*******************
            ISSUE
    *******************/
   //Request pipeline might be being re-defined every request. LOTS of overhead.

    //set site config if applicable
    if(request.explicitHeaders.host) {
        request.setSite(hostnameMap[request.explicitHeaders.host]);
    }

    pipelineStart.run(request);

    /**
     * Post-request
     */
    request.res.on('finish', () => {
        // timing analysis
        // let diffs = [];
        // for(let i=0; i < request.timings.length; i++) {
        //     let t1 = request.timings[i];
        //     if(typeof request.timings[i+1] !== "undefined") {
        //         let t2 = request.timings[i+1];
        //         diffs.push([t1[0], t2[1].getMilliseconds() - t1[1].getMilliseconds()])
        //     } else {
        //         // last timing
        //         diffs.push([t1[0], 0]);
        //     }
        // }

        /**
         * log request timeline
         */
        // for(let i=0; i < diffs.length-1; i++) {
        //     process.stdout.write(`${diffs[i][0]} (${diffs[i][1]}ms) --> `);
        // }
        // process.stdout.write(`${diffs[diffs.length-1][0]}\n`);
    })
}


//temporary handlers for error pages
export function TEMP_Serve404(request:Request): void {
    request.res.writeHead(404);
    request.res.end(`Error 404: No file exists at "${request.explicitHeaders.url}"`);
}

export function TEMP_Serve401(request:Request): void {
    request.res.writeHead(401);
    request.res.end(`Error 401: Not allowed to access resource at "${request.explicitHeaders.url}"`);
}