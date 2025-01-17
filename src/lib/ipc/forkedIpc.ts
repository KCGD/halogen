import { Worker } from "cluster";
import EventEmitter from "events";

export default class IPC {
    workers: Worker[];
    emitter = new EventEmitter();
    on = this.emitter.on;

    constructor() {
        this.workers = [];
    }

    addWorker(worker: Worker): void {
        this.workers.push(worker);
        worker.on('message', (m) => {
            this.emitter.emit("data", m);
        })
    }

    check() {
        if(!process.send) {
           throw `Error: Not a forked process, or process.send not defined.`; 
        }
    }

    write(data: any) {
        if(process.send) {
            process.send(data);
        }
    }
}