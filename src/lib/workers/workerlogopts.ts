import { HalogenConfig } from "../config2/halogenConfig"
import IPC from "../ipc/ipc"
import { logOpts } from "../util/debug";

//********************************* */
//      This module contains
//      presets for the log options
//      in worker processes         
//********************************* */

export function ServerLog(ipc:IPC, path:string): logOpts {
    return {'forward':function(m:any){ipc.write(m)}, 'file':path};
}

export function AccessLog(ipc:IPC, path:string): logOpts {
    return {'forward':function(m:any){ipc.write(m)}, 'file':path};
}