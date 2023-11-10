import { Log, LogType, logOpts } from "../util/debug";


/**
 * LogParent passthrough of log from worker to parent process (primarily used from within the Log function as options.sentToParent)
 * @param type type of log
 * @param debug debug message
 * @param message the content of the log
 * @param options log options
 */
export function LogParent(type:LogType, debug:boolean, message:any, options:logOpts={}): void {
    if(process.send) {
        process.send({type, debug, message, options});
    } else {
        Log(`E`, false, `Not connected to parent process. Cant sent message.`);
    }
}