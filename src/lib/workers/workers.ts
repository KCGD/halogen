import cluster from "cluster";
import { Global, Routes, WorkerKeepaliveOverride } from "../../main";
import { Log, LogType, logOpts } from "../util/debug";
import IPC from "../ipc/ipc";
import { join } from "path";


type WorkerOptions = {
    keepAlive:boolean;
    label:string;
}
export function CreateWorkers(count:number, env:any, options:WorkerOptions): void {
    if(!cluster.isPrimary) {
        throw Error(`Workers can only be created by primary process`);
    }

    for(let i = 0; i < count; i++) {
        env.WORKER_NUM = Global.workercount;
        let thisworker = cluster.fork(env);

        //create IPC
        let workeripc = new IPC();
        workeripc.create(join(Routes.ipc, `worker${env.WORKER_NUM}.sock`));
        workeripc.on('data', function(data:any): void {
            Log(`I`, false, `From worker ${env.WORKER_NUM}: ${String(data)}`);
            workeripc.write(`Hello worker ${env.WORKER_NUM}!`);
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
                CreateWorkers(1, env, options);
            } else {
                Log(`I`, false, `Worker in section [${options.label}] died. Not restarting (specified in options or override passed)`);
                thisworker.destroy();
            }
        })

        Global.workercount++;
    }
}