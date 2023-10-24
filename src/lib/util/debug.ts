import { WriteStream } from "fs";
import { ProcessArgs } from "../../main";
import { red, yellow, green,  } from "cli-color";


type LogType = "I" | "W" | "E"; //Info, Warning, Error


//logs to console
/**
 * Log
 * @param type:LogType - The type of log to write (I = info, W = warning, E = error)
 * @param debug:boolean - Set true to flag message as a debug message (wont be logged if debugging mode is off)
 * @param message:any - The message content
 * @param file:WriteStream (OPTIONAL) - A writestream to write the log to
 * @param silent:boolean (OPTIONAL) - Set true to not log the message to the console (will still write to file if passed)
 */
export function Log(type:LogType, debug:boolean, message:any, file?:WriteStream, silent?:boolean): void {
    let _typeText:string = {"I":green("INFO"), "W":yellow("WARNING"), "E":red("ERROR")}[type];
    if(debug) {
        if(ProcessArgs.debug) { 
            if(!silent) {
                console.log(`[${GetTime()}] [${_typeText}] (${yellow("DEBUG")}): ${message}`);
            }
            if(file) {
                file.write(`[${GetTime()}] [${_typeText}] (${yellow("DEBUG")}): ${message}\n`);
            }
        }
    } else {
        if(!silent) {
            console.log(`[${GetTime()}] [${_typeText}]: ${message}`);
        }
        if(file) {
            file.write(`[${GetTime()}] [${_typeText}] (${yellow("DEBUG")}): ${message}\n`);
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