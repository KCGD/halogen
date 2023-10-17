import * as fs from 'fs';
import * as path from "path";
import * as process from "process";


//debug lib imports
import { Log } from './lib/util/debug';
import { ConfigFileExists, ConfigPath, CreateConfig, HalogenConfig, LoadConfig } from './lib/config/config';


//define process args type
export type processArgs = {
    showHelpDoc:boolean;
    debug:boolean;
}
//define object for process arguments
export var ProcessArgs:processArgs = {
    "showHelpDoc":false,
    "debug":true,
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

    //load halogen config
    Log(`I`, true, `Load configuration from "${ConfigPath}"`);
    Config = LoadConfig(ConfigPath, path.join(path.dirname(ConfigPath), "halogen.conf.defaults.json"));
    console.log(Config);
}
