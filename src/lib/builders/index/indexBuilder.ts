/**
 * Builder file for directory indexing
 * works: pass in the directory and list of files in directory
 * module reads lines from index template file in assets, returns stream and fills in real time
 */

import { createInterface } from "readline";
import { rom } from "../../../main";
import { Http2ServerResponse } from "http2";
import { basename, join } from "path";
import { IncomingMessage, ServerResponse } from "http";
import { Stream } from "stream";
import { Request } from "../../server/Request";

/**
 * Consts denote what variable names to look for in template (replaced with passed in data)
 */
const DIR_VAR = "$dir"; //directory
const LIST_VAR = "$lst"; //file list
const TEMPLATE_PATH = "src/assets/templates/index/index.html"


export function BuildIndexPage(directory:string, files:string[], request: Request): void {
    let currentLocation = basename(directory);

    const rl = createInterface({
        input: rom.readStreamSync(TEMPLATE_PATH)
    })

    // define request write function
    let write = (chunk:any, encoding?:any, callback?:any): void => {
        if(request.req.httpVersionMajor === 2) {
            /**
             * Http 2.x write
             */
            let res = request.res as Http2ServerResponse;
            res.write(chunk);
        } else {
            /**
             * Http 1.x write
             */
            let res = request.res as ServerResponse<IncomingMessage>;
            res._write(chunk, encoding, callback);
        }
    }
    
    rl.on('line', function(line): void {
        if(line.includes("$lst")) {
            //special behavior for list
            for(let i = 0; i < files.length; i++) {
                write(`\t<a href="${encodeURI(join(currentLocation, files[i]))}">${files[i]}</a><br>\n`, "utf-8", (): void => {});
            }
        } else {
            //replace vars
            line = line.replace(/\$dir/g, directory);
            write(line, "utf-8", (): void => {});
        }
    })

    rl.on('close', function() {
        request.res.end();
    })
}