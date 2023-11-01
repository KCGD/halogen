import * as fs from 'fs';
import * as path from "path";
import * as process from "process";


//debug lib imports
import { Log } from './lib/util/debug';
import { parseSync } from './lib/config2/parseSync';
import { HalogenConfig, Server, ValidateConfig } from './lib/config2/halogenConfig';
import { ConfigFileExists, ConfigPath, CreateConfig, EditFile } from './lib/config2/configUtils';
import { WebrootSetup } from './lib/fsUtil/access';
import { ForwardPort } from './lib/port/portForward';
import cluster from 'cluster';


//define process args type
export type processArgs = {
    showHelpDoc:boolean;
    debug:boolean;
    action: "start" | "mksite" | "edconfig" | "testparse";
    targetSite: string | undefined;
}
//define object for process arguments
export var ProcessArgs:processArgs = {
    "showHelpDoc":false,
    "debug":true,
    action: "start",
    targetSite: undefined
}

//export routes
export const Routes = {
    "snapshot": (__dirname)? __dirname : process.cwd() //always targets "src" in snapshot (or real fs if not packaged)
}

//configuration export
export let Config:HalogenConfig = {} as HalogenConfig;


//parse process arguments
for(let i = 0; i < process.argv.length; i++) {
    switch(process.argv[i]) {
        case "--help":
        case "-h": {
            ProcessArgs.showHelpDoc = true;
        } break;

        //action
        case "start":
        case "mksite":
        case "testparse":
        case "edconfig": {
            ProcessArgs.action = process.argv[i] as "start" | "mksite" | "edconfig";
            if(process.argv[i+1]) {
                ProcessArgs.targetSite = process.argv[i+1];
            }
        } break;
    }
}


//main function
Main();
function Main(): void {
    if(ProcessArgs.showHelpDoc) {
        console.log(fs.readFileSync("./src/assets/helpdoc").toString());
        process.exit(0);
    }

    //create halogen config
    if(!ConfigFileExists()) {
        CreateConfig();
    }

    //edit config (moved out of switch incase fixing an error in the config)
    //if main config fails to parse, execution never makes it to the switch, therefore soft-locking you from fixing the error in the config
    if(ProcessArgs.action === "edconfig") {
        if(!ProcessArgs.targetSite) {
            EditFile(ConfigPath);
            process.exit(0);
        } else {
            Log(`E`, false, `WIP: Per-site configuration`);
        }
    }

    //load halogen config
    Log(`I`, true, `Load configuration from "${ConfigPath}"`);
    Config = ValidateConfig(parseSync(ConfigPath));

    //perform webroot setup for each server in config
    let servers = Object.keys(Config.servers);
    for(let i = 0; i < servers.length; i++) {
        let thisServer:Server = Config.servers[servers[i]];
        if(!fs.existsSync(thisServer.root) && thisServer.root !== "none") {
            WebrootSetup(thisServer);
        }
    }

    //determine action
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
        } break;

        //create a new site
        case "mksite": {

        } break;

        //test config parsing for new parser
        case "testparse": {
            console.log(JSON.stringify(parseSync("./testconf.conf"), null, 2));
        }
    }
}
