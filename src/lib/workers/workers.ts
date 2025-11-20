import cluster from "cluster";
import { Global, WorkerKeepaliveOverride } from "../../main";
import IPC from "../ipc/forkedIpc";
import { JsonToLog, Log } from "../util/debug";

type WorkerOptions = {
    keepAlive:boolean;
    label:string;
}

export const WORKER_SIGNALS = {
    "FAIL": "WORKER_FAIL",
    "LIVE": "WORKER_LIVE"
}

// track worker pool startup
// if worker dies before all workers created, abort startup
let workers_started = 0;
let worker_start_failed = false;

export function CreateWorkers(count:number, env:any, options:WorkerOptions): void {
    if(!cluster.isPrimary) {
        throw Error(`Workers can only be created by primary process`);
    }

    for(let i = 0; i < count; i++) {
        // check if worker failed to start
        if(worker_start_failed) {
            break;
        }

        //create IPC
        let workeripc = new IPC();

        let thisenv = {...env}; //individually clone env to not carry over iterating value of Global.workercount
        thisenv.WORKER_NUM = Global.workercount;
        let thisworker = cluster.fork(thisenv);
        workeripc.addWorker(thisworker);

        workeripc.emitter.addListener("data", (data) => {
            switch(String(data)) {
                case WORKER_SIGNALS.LIVE: {
                    workers_started++;
                } break;

                case WORKER_SIGNALS.FAIL: {
                    Log(`E`, false, `Worker encountered error during creation. Aborting.`);
                    process.kill(process.pid, "SIGTERM");
                } break;

                default: {
                    //handle incoming messages from workers
                    try {
                        let log = JsonToLog(String(data));
                        log.options.worker = String(thisenv.WORKER_NUM);        //add worker flag
                        log.options.forward = undefined;                        //strip forward flag
                        Log(log.type, log.debug, log.message, log.options);     //log message
                    } catch (e) {
                        //recieved message was not a log
                        console.log(String(data));
                    }
                }
            }
        })

        //worker startup failure catching
        thisworker.on('error', function(error): void {
            Log(`E`, false, `${options.label} worker failed to start\n${error}`);
        })

        //on worker death
        thisworker.on('exit', function(): void {
            //check if worker keep alive is specified OR the override is passed from main (happens when doing a graceful shutdown)
            if(options.keepAlive && !WorkerKeepaliveOverride) {
                Log(`I`, false, `Worker in section [${options.label}] died, restarting`);
                thisworker.destroy();
                CreateWorkers(1, thisenv, options);
            } else {
                // override enabled. let worker close without trying to revive it.
            }
        })

        Global.workercount++;
    }
}