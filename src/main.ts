import * as fs from 'fs';
import * as path from "path";
import * as process from "process";


//debug lib imports
import { cpus } from 'os';
import cluster from 'cluster';
import IPC from './lib/ipc/ipc';
import { Log } from './lib/util/debug';
import { WebrootSetup } from './lib/fsUtil/access';
import { parseSync } from './lib/config2/parseSync';
import { ForwardPort } from './lib/port/portForward';
import { CreateWorkers } from './lib/workers/workers';
import { ValidateSiteConfig } from './lib/config2/siteConfig';
import { HalogenConfig, Server, ValidateConfig } from './lib/config2/halogenConfig';
import { ConfigFileExists, ConfigPath, CreateConfig, EditFile } from './lib/config2/configUtils';
import { AccessLog, ServerLog } from './lib/workers/workerlogopts';
import { CreateHalogenServer } from './lib/server/core';
import { Async } from './lib/async/async';

//rom import
export const rom = require('./rom.js');

//define process args type
export type processArgs = {
    showHelpDoc:boolean;
    printLicense:boolean;
    debug:boolean;
    action: "start" | "mksite" | "edconfig" | "testparse";
    targetSite: string | undefined;
    targetServer: string | undefined;
}
//define object for process arguments
export var ProcessArgs:processArgs = {
    "showHelpDoc":false,
    "printLicense":false,
    "debug":true,
    action: "start",
    targetSite: undefined,
    targetServer: undefined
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
export let WorkerKeepaliveOverride:boolean = false;


//parse process arguments
for(let i = 0; i < process.argv.length; i++) {
    switch(process.argv[i]) {
        case "--help":
        case "-h": {
            ProcessArgs.showHelpDoc = true;
        } break;

        case "--license": {
            ProcessArgs.printLicense = true;
        } break;

        case "testparse": {
            console.log(ValidateConfig(parseSync(ConfigPath)));
            process.exit(0);
        } break;

        case "testsiteparse": {
            console.log((ValidateSiteConfig(parseSync("/var/halogen/server/www/default/site.conf"))));
            process.exit(0);
        } break;

        //action
        case "start":
        case "mksite":
        case "edconfig": {
            ProcessArgs.action = process.argv[i] as "start" | "mksite" | "edconfig";
            if(process.argv[i+1] && process.argv[i+2]) {
                ProcessArgs.targetServer = process.argv[i+1];
                ProcessArgs.targetSite = process.argv[i+2];
            }
        } break;
    }
}


//main function
Main();
function Main(): void {
    if(ProcessArgs.showHelpDoc && !cluster.isWorker) {
        rom.readFile("src/assets/helpdoc", (err:any, res:any) => {
            console.log(res.toString());
            process.exit(0);
        })
    }

    /**
     * Print license if --license flag passed
     */
    if(ProcessArgs.printLicense && !cluster.isWorker) {
        rom.readFile("LICENSE", (err:any, res:any) => {
            console.log(res.toString());
            process.exit(0);
        })
    }

    //split based on cluster status
    if(cluster.isWorker) {
        //load config, get target server from env, start server, etc
        //started from worker lib in primary thread
        //by now all required setup has been completed and server should focus on starting and running
        //CHECK DEVNOTES FOR SPESIFICATION
        Config = ValidateConfig(parseSync(ConfigPath));

        if(process.env.HALOGEN_TARGET_SERVER) {
            let targetServer:string = process.env.HALOGEN_TARGET_SERVER;

            //initialize the server
            CreateHalogenServer(targetServer);
        } else {
            Log(`E`, false, `variable HALOGEN_TARGET_SERVER is not defined. Cannot determine target server.`);
        }
    //process is primary process
    } else {
        //create temporary paths
        if(fs.existsSync(Routes.tmp)) {
            fs.rmSync(Routes.tmp, {'recursive':true});
        }
        if(fs.existsSync(Routes.ipc)) {
            fs.rmSync(Routes.ipc, {'recursive':true});
        }
        fs.mkdirSync(Routes.tmp);
        fs.mkdirSync(Routes.ipc);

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
            Log(`I`, true, `Load configuration from "${ConfigPath}"`);
            Config = ValidateConfig(parseSync(ConfigPath));

            //edit config (moved out of switch incase fixing an error in the config)
            //if main config fails to parse, execution never makes it to the switch, therefore soft-locking you from fixing the error in the config
            if(ProcessArgs.action === "edconfig") {
                if(!ProcessArgs.targetSite && !ProcessArgs.targetServer) {
                    EditFile(ConfigPath);
                    process.exit(0);
                } else {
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
                        if(!Config.servers[ProcessArgs.targetServer]) {
                            Log(`E`, false, `No server defined with name "${ProcessArgs.targetServer}"`);
                            process.exit(1);
                        } else {
                            /**
                             * Make sure server has a root
                             */
                            if(Config.servers[ProcessArgs.targetServer].root === "none") {
                                Log(`E`, false, `Server "${ProcessArgs.targetServer}" has no root path`);
                                process.exit(1);
                            } else {
                                /**
                                 * Make sure site config exists
                                 */
                                if(!fs.existsSync(path.join(Config.servers[ProcessArgs.targetServer].root, "www", ProcessArgs.targetSite))) {
                                    Log(`E`, false, `Site "${ProcessArgs.targetSite}" does not exist in server "${ProcessArgs.targetServer}"`);
                                    process.exit(1);
                                } else {
                                    /**
                                     * Site can be edited
                                     */
                                    EditFile(path.join(Config.servers[ProcessArgs.targetServer].root, "www", ProcessArgs.targetSite, "site.conf"));
                                }
                            }
                        }
                    }
                }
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
                            Log(`E`, false, `Webroot setup failed for: ${thisServer.root}`);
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
                case "start": {
                    //default site created by now, strart by for each server: port forwarding and starting threads (each one should read all configs in www/*)
                    let servers:string[] = Object.keys(Config.servers);
                    Log(`I`, true, `Starting ${servers.length} servers: ${servers.join(', ')}`);

                    //set up port forwarding
                    for(let i = 0; i < servers.length; i++) {
                        let thisServer:Server = Config.servers[servers[i]];
                        Log(`I`, true, `[START UP]: Forwarding port ${thisServer.port} ==> ${thisServer.workerport}`);
                        ForwardPort(["TCP", "UDP"], parseInt(thisServer.port), parseInt(thisServer.workerport));
                    }

                    //start up workers (pass target server through env in cluster fork method). use worker lib.
                    //worker thread picks up in cluster is primary check at start of main
                    for(let i = 0; i < servers.length; i++) {
                        let thisServer:Server = Config.servers[servers[i]];
                        let workeramt:number = parseInt(thisServer.workers);

                        //0 translates to max threads. 
                        if(workeramt === 0) {
                            workeramt = cpus().length;
                        }

                        //spawn workers
                        Log(`I`, true, `Starting ${workeramt} workers for ${servers[i]}`);
                        CreateWorkers(workeramt, {'HALOGEN_TARGET_SERVER':servers[i]}, {keepAlive:true, label:servers[i]});
                    }
                } break;

                //create a new site
                case "mksite": {

                } break;
            }
        }    
    }
}


//handle siginit/sigquit
// if(cluster.isPrimary && process && process.on) {
//     Log(`W`, false, `Primary process has the thing`)
//     process.on('SIGINT', HandleProcessExit);
//     process.on('SIGTERM', HandleProcessExit);
//     process.on('SIGQUIT', HandleProcessExit);

//     function HandleProcessExit(): void {
//         Log(`I`, false, `Recieved kill signal, closing workers`);

//         //disable worker reviving
//         WorkerKeepaliveOverride = true;

//         //send each worker the 'SIGINT' signal
//         //@ts-ignore - cluster.workers is an object with string properties. nodejs types it as a dict which is not marked as compatible, even though it is.
//         while(cluster.workers && Object.keys(cluster.workers).length > 0) {
//             cluster.workers['0']?.kill('SIGINT');
//             Log(`I`, true, `Killed worker, ${Object.keys(cluster.workers).length} workers remaining`);
//         }

//         Log(`I`, false, `Server graceful shutdown completed`);
//         process.exit(0);
//     }
// }