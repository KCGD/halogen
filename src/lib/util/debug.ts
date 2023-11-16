import { WriteStream, createWriteStream } from "fs";
import { ProcessArgs } from "../../main";
import { red, yellow, green,  } from "cli-color";
import { LogParent } from "../workers/message";


export type LogType = "I" | "W" | "E"; //Info, Warning, Error


//collection of writestreams for open logs
export let LogStreamCollection:{[key:string]: WriteStream} = {};


//logs to console
/**
 * Log helps with logging
 * @param type Type of log to write (I = info, W = warning, E = error)
 * @param debug Set true to flag message as a debug message (wont be logged if debugging mode is off)
 * @param message The message content
 * @param options - file: a file path (this is passthrough-only if sendToParent is enabled), silent: silence the stdio output of the log, sendToParent: send to parent process if applicable
 */
export type logOpts = {
    file?: string,
    silent?: boolean,
    sendToParent?: boolean,
}
export function Log(type:LogType, debug:boolean, message:any, options:logOpts={}): void {
    let _typeText:string = {"I":green("INFO"), "W":yellow("WARNING"), "E":red("ERROR")}[type];
    if(debug) {
        if(ProcessArgs.debug) { 
            if(options && !options.silent) {
                console.log(`[${GetTime()}] [${_typeText}] (${yellow("DEBUG")}): ${message}`);
            }
            if(options && options.file) {
                //optimized with streaming
                if(!LogStreamCollection[options.file]) {
                    LogStreamCollection[options.file] = createWriteStream(options.file);
                }
                LogStreamCollection[options.file].write(`[${GetTime()}] [${_typeText}] (${yellow("DEBUG")}): ${message}\n`);
            }
        }
    } else {
        if(options && !options.silent) {
            console.log(`[${GetTime()}] [${_typeText}]: ${message}`);
        }
        if(options && options.file && !options.sendToParent) {
            //optimized with streaming
            if(!LogStreamCollection[options.file]) {
                LogStreamCollection[options.file] = createWriteStream(options.file);
            }
            LogStreamCollection[options.file].write(`[${GetTime()}] [${_typeText}] (${yellow("DEBUG")}): ${message}\n`);
        }
        if(options && options.sendToParent) {
            if(process.send) {
                LogParent(type, debug, message, options);
            } else {
                Log(`E`, false, `No parent process connected`);
            }
        }
    }
}


//get current time as string
export function GetTime():string {
    let dt = new Date();

    let date = ("0" + dt.getDate()).slice(-2);
    let month = ("0" + (dt.getMonth() + 1)).slice(-2);
    let year = dt.getFullYear();
    let hours = dt.getHours();
    let minutes = dt.getMinutes();
    let seconds = dt.getSeconds();
    
    return (year + "-" + month + "-" + date + "_" + hours + ":" + minutes + ":" + seconds)
}