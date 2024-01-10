import { HalogenConfig } from "../config2/halogenConfig"
import IPC from "../ipc/ipc"

//********************************* */
//      This module contains
//      presets for the log options
//      in worker processes         
//********************************* */

export function ServerLogWorker(ipc:IPC, Config:HalogenConfig) {
    return {'forward':function(m:any){ipc.write(m)}, 'file':Config.logging.serverlog};
}

export function AccessLogWorker(ipc:IPC, Config:HalogenConfig) {
    return {'forward':function(m:any){ipc.write(m)}, 'file':Config.logging.accesslog};
}