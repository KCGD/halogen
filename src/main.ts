import * as fs from 'fs';
import * as path from "path";
import cluster from 'cluster';

import { execSync } from 'child_process';
import { cpus } from 'os';
import { Async } from './lib/async/async';
import { ConfigFileExists, ConfigPath, CreateConfig } from './lib/config2/configUtils';
import { HalogenConfig, Server, ValidateConfig } from './lib/config2/halogenConfig';
import { parseSync } from './lib/config2/parseSync';
import { ValidateSiteConfig } from './lib/config2/siteConfig';
import { WebrootSetup } from './lib/fsUtil/access';
import { ForwardPort } from './lib/port/portForward';
import { CreateHalogenServer } from './lib/server/core';
import { InitCompressionSnapshot } from './lib/util/compressionSnapshot';
import { Log, LogStreamCollection } from './lib/util/debug';
import { EditConfig } from './lib/util/EditConfig';
import { printProps } from './lib/util/query';
import { make_shell } from './lib/util/shell';
import { Mksite } from './lib/util/site';
import { Spinlock } from './lib/util/spinlock';
import { CreateWorkers, WORKER_SIGNALS } from './lib/workers/workers';
import { isSea } from 'node:sea';
import { failwith } from './lib/util/common';
import IPC from './lib/ipc/forkedIpc';

//rom import
export let rom:any;
const unpacked_rom_path = path.join(process.cwd(), "./src/.tsOut/rom.mjs");

//source map support
require('source-map-support').install();

export enum Action {
    Start = "start",
    Mksite = "mksite",
    Edsite = "edsite",
    Edconfig = "edconfig",
    Query = "query",
    Goto = "goto",
}

export enum Query {
    Server = "server",
    Site = "site"
}

//define process args type
export type processArgs = {
    showHelpDoc:boolean;
    printLicense:boolean;
    debug:boolean;
    action: Action;
    targetSite: string | undefined;
    targetServer: string | undefined;
    skipEdit: boolean;
    printVer: boolean;
    queryType: Query;
    query: string[];
    find: string[];
    specify_editor:string | undefined;
}
//define object for process arguments
export var ProcessArgs:processArgs = {
    "showHelpDoc":false,
    "printLicense":false,
    "debug":false,
    action: Action.Start,
    targetSite: undefined,
    targetServer: undefined,
    skipEdit: false,
    printVer: false,
    queryType: Query.Server,
    query: [],
    find: [],
    specify_editor: undefined,
}

//export routes
export const Routes = {
    "tmp": "/tmp/halogen",
    "ipc": "/tmp/halogen/ipc",
}


//export global variables
export let Global = {
    workercount:0,
}

//configuration export
export let Config:HalogenConfig = {} as HalogenConfig;

//shutdown variable (for overriding the keepalive flag in workers)
export let WorkerKeepaliveOverride:boolean = true;

//parse process arguments
for(let i = 0; i < process.argv.length; i++) {
    switch(process.argv[i]) {
        case "--help":
        case "-h": {
            ProcessArgs.showHelpDoc = true;
        } break;

        case "--debug": {
            ProcessArgs.debug = true;
        } break;

        case "--license": {
            ProcessArgs.printLicense = true;
        } break;

        case "--version": {
            ProcessArgs.printVer = true;
        } break;

        /**
         * Skip edit flag
         * used in mksite
         */
        case "--noedit": {
            ProcessArgs.skipEdit = true;
        } break;

        // specify editor with -ed (overrides editor in config)
        case "-ed": {
            ProcessArgs.specify_editor = process.argv[i+1];
            if(!ProcessArgs.specify_editor) {
                Log(`E`, false, `-ed requires a value.`);
                process.exit(1);
            }
        } break;

        case "testparse": {
            console.log(JSON.stringify(ValidateConfig(parseSync(ConfigPath)), null, 2));
            process.exit(0);
        } break;

        case "testsiteparse": {
            console.log((ValidateSiteConfig(parseSync("/var/halogen/server/www/default/site.conf"))));
            process.exit(0);
        } break;

        //action
        case "start":
        case "mksite":
        case "edconfig":
        case "edsite": {
            ProcessArgs.action = process.argv[i] as Action;
            if(process.argv[i+1] && process.argv[i+2]) {
                ProcessArgs.targetServer = process.argv[i+1];
                ProcessArgs.targetSite = process.argv[i+2];
            }
        } break;

        //query
        //query structure [name or all, prop / all, prop, prop...]
        case "query": {
            ProcessArgs.action = Action.Query;

            /**
             * Determine query type
             */
            if(process.argv[i+1]) {
                switch(process.argv[i+1]) {
                    case Query.Server: {
                        ProcessArgs.queryType = Query.Server;
                    } break;

                    case Query.Site: {
                        ProcessArgs.queryType = Query.Site;
                    } break;

                    default:
                        Log(`E`, false, `Unknown query type "${process.argv[i+1]}"`);
                        process.exit(1);
                }
            } else {
                Log(`E`, false, `No query type provided`);
                process.exit(1);
            }

            /**
             * Determine query
             */
            let ii = i + 2;
            while(process.argv[ii]) {
                ProcessArgs.query.push(process.argv[ii]);
                ii++;
            }
        } break;

        // Goto
        case "goto": {
            ProcessArgs.action = Action.Goto;
            //use query
            let ii = i + 1;
            while(process.argv[ii]) {
                ProcessArgs.query.push(process.argv[ii]);
                ii++;
            }
        } break;

        // find (for query)
        case "--find": {
            let t = process.argv[i+1];
            if(typeof t  !== "string") {
                Log(`E`, false, `No provided term to find.`);
                process.exit(1);
            }

            ProcessArgs.find = t.split(",").map((e) => {return e.trim()});
        } break;

        // build info
        case "--build-info": {
            let buildinfo;

            try {
                buildinfo = require("./buildinfo.js")();
            } catch (e) {
                Log(`E`, false, `Failed to load build info. Was it included in the build?`);
                console.error("(This command will always fail in development environment).");
                console.error(e);
                process.exit(1);
            }

            for(const k of Object.keys(buildinfo)) {
                console.log(`${k}: ${buildinfo[k]}`);
            }

            process.exit(0);

        } break;
    }
}


//main function
async function rom_preload() {
    if (isSea()) {
        //@ts-ignore
        rom = (await import('./rom.mjs')).default;
    } else {
        rom = (await import(unpacked_rom_path)).default;
    }
}
function Main(): void {
    if(ProcessArgs.showHelpDoc && cluster.isPrimary) {
        rom.readFile("src/assets/helpdoc", (err:any, res:any) => {
            console.log(res.toString());
            process.exit(0);
        })
    }

    /**
     * Print license if --license flag passed
     */
    if(ProcessArgs.printLicense && cluster.isPrimary) {
        rom.readFile("LICENSE", (err:any, res:any) => {
            console.log(res.toString());
            process.exit(0);
        })
    }

    /**
     * Print version
     */
    if(ProcessArgs.printVer && cluster.isPrimary) {
        rom.readFile("src/assets/helpdoc", (err:any, file:Buffer) => {
            console.log(file.toString().split("\n")[0]);
            process.exit(0);
        })
    }

    //split based on cluster status
    if(cluster.isWorker) {
        // create IPC wrapper instance between worker and parent
        let ipc = new IPC();
        ipc.check();

        //load config, get target server from env, start server, etc
        //started from worker lib in primary thread
        //by now all required setup has been completed and server should focus on starting and running
        //CHECK DEVNOTES FOR SPESIFICATION
        try {
            Config = ValidateConfig(parseSync(ConfigPath));
        } catch (e) {
            Log(`E`, false, e);
            ipc.write(WORKER_SIGNALS.FAIL);
            return;
        }

        if(process.env.HALOGEN_TARGET_SERVER) {
            let targetServer:string = process.env.HALOGEN_TARGET_SERVER;

            //initialize the server
            try {
                CreateHalogenServer(targetServer);
            } catch (e) {
                Log(`E`, false, `Failed to start server: ${e}`);
                ipc.write(WORKER_SIGNALS.FAIL);
                return;
            }
        } else {
            failwith(`variable HALOGEN_TARGET_SERVER is not defined. Cannot determine target server.`);
        }
    //process is primary process
    } else {
        //create halogen config
        if(!ConfigFileExists()) {
            CreateConfig(() => {
                _afterConfigCreated();
            });
        } else {
            _afterConfigCreated();
        }

        //resume after config created (due to async)
        function _afterConfigCreated() {
            //load halogen config
            Log(`I`, false, `Load configuration from "${ConfigPath}"`);

            // load config
            try {
                Config = ValidateConfig(parseSync(ConfigPath));
            } catch (e) {
                failwith(`Config validation error:\n${ConfigPath}:\n\n${e}\n`);
            }

            //perform webroot setup for each server in config
            let servers = Object.keys(Config.servers);
            let sync = new Async();
            sync.set(servers.length);
            sync.setCallback(_action);

            for(let i = 0; i < servers.length; i++) {
                let thisServer:Server = Config.servers[servers[i]];
                if(!fs.existsSync(thisServer.root) && thisServer.root !== "none") {
                    WebrootSetup(thisServer, (status:boolean) => {
                        if(status) {
                            //webroot setup completed
                            sync.resolve();
                        } else {
                            failwith(`Webroot setup failed for: ${thisServer.root}`);
                        }
                    });
                } else {
                    //no webroot setup needed
                    sync.resolve();
                }
            }
        }

        //determine action
        function _action() {
            switch (ProcessArgs.action) {
                //continue startup (this is the default)
                case Action.Start: {
                    // initialize log files
                    Log(`I`, false, `[--- BEGIN LOG ---]`, {"file": Config.logging.accesslog.path, "silent": true});
                    Log(`I`, false, `[--- BEGIN LOG ---]`, {"file": Config.logging.serverlog.path, "silent": true});

                    // init log snapshot
                    let logs = Object.keys(Config.logging);
                    for(const log of logs) {
                        try {
                            if(Config.logging[log].compression) {
                                InitCompressionSnapshot(Config.logging[log]);
                            }
                        } catch (e) {
                            Log(`E`, false, `Failed to initialize compression snapshot for ${path.basename(Config.logging[log].path)}`);
                        }
                    }

                    //default site created by now, strart by for each server: port forwarding and starting threads (each one should read all configs in www/*)
                    let servers:string[] = Object.keys(Config.servers);

                    // remove servers whch are not enabled
                    servers = servers.filter((name:string) => {
                        return (Config.servers[name].enabled === "true");
                    });

                    // catch if no servers enabled
                    if(servers.length < 1) {
                        failwith(`No servers are enabled. Please enable at least one.`);
                    }

                    Log(`I`, false, `Starting ${servers.length} servers: ${servers.join(', ')}`);

                    //set up port forwarding
                    for(let i = 0; i < servers.length; i++) {
                        let thisServer:Server = Config.servers[servers[i]];
                        Log(`I`, true, `[START UP]: Forwarding port ${thisServer.port} ==> ${thisServer.workerport}`);
                        ForwardPort(["TCP", "UDP"], parseInt(thisServer.port), parseInt(thisServer.workerport));
                    }

                    //create temporary paths
                    try {
                        if(fs.existsSync(Routes.tmp)) {
                            fs.rmSync(Routes.tmp, {'recursive':true});
                        }
                        if(fs.existsSync(Routes.ipc)) {
                            fs.rmSync(Routes.ipc, {'recursive':true});
                        }
                        fs.mkdirSync(Routes.tmp);
                        fs.mkdirSync(Routes.ipc);
                    } catch (e) {
                        failwith(`Could not create ${Routes.tmp}. ${e}`);
                    }

                    //start up workers (pass target server through env in cluster fork method). use worker lib.
                    //worker thread picks up in cluster is primary check at start of main
                    for(let i = 0; i < servers.length; i++) {
                        let thisServer:Server = Config.servers[servers[i]];
                        let workeramt:number = parseInt(thisServer.workers);

                        //0 translates to max threads. 
                        if(workeramt === 0) {
                            workeramt = cpus().length;

                            // failsafe if cpus.length fails
                            if(workeramt === 0) {
                                Log(`W`, false, `Couldnt not determine number of cpus, falling back to nproc.`);

                                try {
                                    workeramt = parseInt(execSync("nproc").toString());
                                } catch (e) {
                                    Log(`E`, false, `nproc returned an unreadable result. ${e}`);
                                    process.exit(1);
                                }
                            }
                        }

                        //spawn workers if enabled
                        if(thisServer.enabled === "true") {
                            // Log(`I`, false, `Starting ${workeramt} workers for ${servers[i]}`);
                            CreateWorkers(workeramt, {'HALOGEN_TARGET_SERVER':servers[i]}, {keepAlive:true, label:servers[i]}, () => {
                                Log(`I`, false, `[${servers[i]}] running on port ${Config.servers[servers[i]].port}`);
                            });
                        }
                    }
                } break;

                /**
                 * Create a new site (in specified server root (www))
                 */
                case Action.Mksite: {
                    Mksite(Config);
                } break;

                /**
                 * Query
                 */
                case Action.Query: {
                    switch(ProcessArgs.queryType) {
                        case Query.Server: {
                            let object = Config.servers;

                            /**
                             * Run query
                             */
                            let items:string[] = [];
                            let props:string[] | "all" = [];

                            //get servers
                            if(!ProcessArgs.query[0] || ProcessArgs.query[0] === "all") {
                                items = Object.keys(object);
                            } else {
                                items = ProcessArgs.query[0].split(",");
                            }

                            //get props
                            if(!ProcessArgs.query[1] || ProcessArgs.query[1] === "all") {
                                props = "all";
                            } else {
                                props = ProcessArgs.query[1].split(",");
                            }

                            //print props
                            for(const item in items) {
                                //verify server
                                if(!object[items[item]]) {
                                    Log(`E`, false, `No server exists with name "${items[item]}".`);
                                    continue;
                                }

                                console.log(`~ ${items[item]}`);
                                printProps(object[items[item]], props, 4, true, ProcessArgs.find);
                            }
                        } break;

                        /**
                         * Site query
                         */
                        case Query.Site: {
                            /**
                             * Run query
                             */
                            let items:string[] = [];
                            let props:string[] | "all" = [];
                            let this_server: Server;

                            //define servers
                            let servers:string[];
                            if(ProcessArgs.query[0] && !(ProcessArgs.query[0] === "all")) {
                                servers = ProcessArgs.query[0].split(",");
                            } else {
                                servers = Object.keys(Config.servers);
                            }

                            for(const i in servers) {
                                let server_name = servers[i];

                                //confirm server
                                if(!Object.keys(Config.servers).includes(server_name)) {
                                    Log(`E`, false, `No server exists with name "${server_name}".`);
                                    process.exit(1);
                                }

                                //define server
                                this_server = Config.servers[server_name];

                                //make sure server has root
                                if(!this_server.root || this_server.root === "none") {
                                    Log(`E`, false, `Server "${server_name}" has no root directory.`);
                                    continue;
                                }

                                //get site (from server webroot)
                                if(!ProcessArgs.query[1] || ProcessArgs.query[1] === "all") {
                                    items = fs.readdirSync(path.join(this_server.root, "www"));
                                } else {
                                    items = ProcessArgs.query[1].split(",");
                                }

                                //get props
                                if(!ProcessArgs.query[2] || ProcessArgs.query[2] === "all") {
                                    props = "all";
                                } else {
                                    props = ProcessArgs.query[2].split(",");
                                }

                                //print props
                                console.log(`~ ${server_name}`);
                                for(const item in items) {
                                    //verify site
                                    if(!fs.existsSync(path.join(this_server.root, "www", items[item], "site.conf"))) {
                                        Log(`E`, false, `No site with name "${items[item]}" exists under server "${ProcessArgs.query[0]}".`);
                                        continue;
                                    }

                                    let site_config = ValidateSiteConfig(parseSync(path.join(this_server.root, "www", items[item], "site.conf")));

                                    console.log(`    ~ ${items[item]}`);
                                    printProps(site_config, props, 8, true, ProcessArgs.find);
                                }
                            }
                        } break;
                    }
                } break;

                /**
                 * "goto" command
                 * Drop user into a shell based in the specified server / site
                 */
                case Action.Goto: {
                    //figure out path
                    switch (ProcessArgs.query[0]) {
                        case "site": {
                            if(!Object.keys(Config.servers).includes(ProcessArgs.query[1])) {
                                Log(`E`, false, `No server exists with name "${ProcessArgs.query[1]}".`);
                                process.exit(1);
                            }

                            //define server
                            let this_server = Config.servers[ProcessArgs.query[1]];

                            // confirm root directory
                            if(!this_server.root || this_server.root === "none") {
                                Log(`E`, false, `Server "${ProcessArgs.query[1]}" has no root directory.`);
                                process.exit(1);
                            }

                            // confirm site
                            let site_path = path.join(this_server.root, "www", ProcessArgs.query[2]);
                            if(!fs.existsSync(site_path)) {
                                Log(`E`, false, `No site with name "${ProcessArgs.query[2]}" exists in server "${ProcessArgs.query[1]}"`);
                                process.exit(1);
                            }

                            // spawn shell
                            try {
                                make_shell(site_path);
                                process.exit(0);
                            } catch (e) {
                                Log(`E`, false, `Encountered error when spawning shell: ${e}.`);
                                process.exit(1);
                            }
                        } break;

                        case "server": {
                            if(!Object.keys(Config.servers).includes(ProcessArgs.query[1])) {
                                Log(`E`, false, `No server exists with name "${ProcessArgs.query[1]}".`);
                                process.exit(1);
                            }

                            //define server
                            let this_server = Config.servers[ProcessArgs.query[1]];

                            // confirm root directory
                            if(!this_server.root || this_server.root === "none") {
                                Log(`E`, false, `Server "${ProcessArgs.query[1]}" has no root directory.`);
                                process.exit(1);
                            }

                            //create shell in server root directory
                            try {
                                make_shell(this_server.root);
                                process.exit(0);
                            } catch (e) {
                                Log(`E`, false, `Encountered error when spawning shell: ${e}.`);
                                process.exit(1);
                            }
                        } break;

                        default:
                            Log(`E`, false, `Unknown goto type "${ProcessArgs.query[0]}".`);
                            process.exit(1);
                    }
                } break;

                /**
                 * Spawn editor for server config
                 */
                case Action.Edconfig: {
                    EditConfig(Config);
                } break;

                /**
                 * Spawn editor for specified site configuration
                 */
                case Action.Edsite: {
                    EditConfig(Config, ProcessArgs.targetServer, ProcessArgs.targetSite);
                } break;

                default: {
                    Log(`E`, false, `Unknown action: ${ProcessArgs.action}.`);
                    process.exit(1);
                }
            }
        }    
    }
}


//handle siginit/sigquit
if(cluster.isPrimary) {
    // standard exits
    process.on('SIGINT', HandleProcessExit);
    process.on('SIGQUIT', HandleProcessExit);

    // failed startup / abort
    process.on('SIGTERM', (sig) => {HandleProcessExit(sig, 1)});

    let shuttingDown = false;
    function HandleProcessExit(code:any, exitcode?:number): void {
        if(shuttingDown) {return};

        shuttingDown = true;

        Log(`I`, true, `Recieved ${code}`);

        //disable worker reviving
        WorkerKeepaliveOverride = true;

        //send each worker the 'SIGINT' signal
        //@ts-ignore - cluster.workers is an object with string properties. nodejs types it as a dict which is not marked as compatible, even though it is.
        if(cluster.workers){
            Log(`I`, false, `Closing workers.`);
            for(const w of Object.keys(cluster.workers)) {
                cluster.workers[w]?.send("SIGTERM")
            }  
        }

        // wait for all workers to be closed
        let closeWithWorkers = new Spinlock((): boolean => {
            let all_closed = true;
            if(!cluster.workers) {
                return true;
            }

            // check if all workers in cluster have shut down.
            for(const w in cluster.workers) {
                if(!cluster.workers[w]?.isDead()) {
                    all_closed = false;
                    cluster.workers[w]?.kill();
                }
            }

            //console.log(`all closed: ${all_closed}`);
            return all_closed;
        }, () => {
            // all workers are closed.
            // close all log streams
            Log(`I`, false, `Closing logs.`);
            let stream_names = Object.keys(LogStreamCollection);
            for(const i of stream_names) {
                LogStreamCollection[i].close();
            }

            // shut down the server
            Log(`I`, false, `Shutdown.`);
            process.exit(exitcode ?? 0);
        }, 100);
    }
}


rom_preload().catch(() => {
    console.error(`ERROR: Rom preload failed.`);
}).then(() => {
    Main();
})