/**
 * Builder file for directory indexing
 * works: pass in the directory and list of files in directory
 * module reads lines from index template file in assets, returns stream and fills in real time
 */

import { statSync } from "fs";
import { IncomingMessage, ServerResponse } from "http";
import { Http2ServerResponse } from "http2";
import { basename, join } from "path";
import { createInterface } from "readline";
import { rom } from "../../../main";
import { Request } from "../../server/Request";
import { Log } from "../../util/debug";
import { humanFileSize, tableContent, tableHeader } from "./indexTableTempalte";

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
        /**
         * Table header
         */
        if(line.includes("$hd")) {
            write(tableHeader());
        }

        /**
         * Table body
         */
        else if(line.includes("$lst")) {
            // write parent directory line
            write(tableContent(
                "..",
                "<== Parent Directory",
                "",
                ""
            ), "utf-8", () => {});

            //special behavior for list
            for(let i = 0; i < files.length; i++) {
                // double check this
                //@ts-ignore - safe here (site has been confirmed)
                let path = join(request.server.root, "www", request.site.name, request.site.root, decodeURI(request.explicitHeaders.pathname), files[i]);

                // try getting file stats. this can fail unexpectedly in some cases.
                let stat;
                try {
                    stat = statSync(path);
                } catch (e) {
                    Log(`W`, false, `could not stat "${path}"`);
                    continue;
                }

                // write table body line to client
                write(tableContent(
                    encodeURI(join(request.explicitHeaders.pathname, files[i])),
                    files[i],
                    stat.mtime.toDateString(),
                    stat.isDirectory()? "" : humanFileSize(stat.size)
                ), "utf-8", (): void => {});
            }
        } else {
            //replace vars
            line = line.replace(/\$dir/g, directory);
            write(`${line}\n`, "utf-8", (): void => {});
        }
    })

    rl.on('close', function() {
        request.res.end();
    })
}