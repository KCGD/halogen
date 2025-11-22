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

export function CreateWorkers(count:number, env:any, options:WorkerOptions, ondone?:() => any): void {
    // track worker pool startup
    // if worker dies before all workers created, abort startup
    let workers_started = 0;
    let worker_start_failed = false;

    if(!cluster.isPrimary) {
        throw Error(`Workers can only be created by primary process`);
    }

    function _createWorker(i:number, count:number, onlive?:() => any, onerror?:(e?:any) => any, ondead?:() => any) {
        // check if worker failed to start
        if(worker_start_failed) {
            return;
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
                    onlive ? onlive() : 0;
                } break;

                case WORKER_SIGNALS.FAIL: {
                    onerror? onerror() : 0;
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
            onerror ? onerror(`${options.label} worker failed to start\n${error}`) : 0;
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

    // handle worker failing to start up
    function _worker_error_handler(e?:any) {
        // worker startup failed
        Log(`E`, false, `Worker died during startup. Aborting. ${e ? e : ''}`);
        process.kill(process.pid, "SIGTERM");
    }

    // handle worker dying
    function _worker_dead_handler() {
        // if override set, do not revive worker
        if(!WorkerKeepaliveOverride) {
            CreateWorkers(1, env, options, () => {
                Log(`I`, true, `Revived worker under ${options.label}`);
            })
        }
    }

    // create one worker initially to test
    _createWorker(0, count, () => {
        workers_started++;

        // case for single worker server
        if(workers_started === count) {
            ondone ? ondone() : 0;
        }

        // create the rest of the workers
        for(let i = 1; i < count - 1; i++) {
            _createWorker(i, count, () => {
                // increment started workers, call ondone if all started
                workers_started++;

                if(workers_started === count - 1) {
                    ondone ? ondone() : 0;
                }
            }, _worker_error_handler, _worker_dead_handler);
        }
    }, 
    _worker_error_handler, 
    _worker_dead_handler)
}