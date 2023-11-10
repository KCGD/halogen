import cluster from "cluster";
import { WorkerKeepaliveOverride } from "../../main";
import { Log, LogType, logOpts } from "../util/debug";


type WorkerOptions = {
    keepAlive:boolean;
    label:string;
}
export function CreateWorkers(count:number, env:any, options:WorkerOptions): void {
    if(!cluster.isPrimary) {
        throw Error(`Workers can only be created by primary process`);
    }

    for(let i = 0; i < count; i++) {
        let thisworker = cluster.fork(env);

        //worker startup failure catching
        thisworker.on('error', function(error): void {
            Log(`E`, false, `${options.label} worker failed to start\n${error}`);
        })

        //on worker message
        thisworker.on('message', function(message:{type:LogType, debug:boolean, message:any, options?:logOpts}): void {
            //this should be passed to server activity log
            Log(message.type, message.debug, message.message, message.options);
        })

        //on worker death
        thisworker.on('exit', function(): void {
            //check if worker keep alive is specified OR the override is passed from main (happens when doing a graceful shutdown)
            if(options.keepAlive && !WorkerKeepaliveOverride) {
                Log(`I`, false, `Worker in section [${options.label}] died, restarting`);
                thisworker.destroy();
                CreateWorkers(1, env, options);
            } else {
                Log(`I`, false, `Worker in section [${options.label}] died. Not restarting (specified in options or override passed)`);
                thisworker.destroy();
            }
        })
    }
}