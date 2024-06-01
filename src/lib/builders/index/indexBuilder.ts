/**
 * Builder file for directory indexing
 * works: pass in the directory and list of files in directory
 * module reads lines from index template file in assets, returns stream and fills in real time
 */

import { createInterface } from "readline";
import { Stream, Writable } from "stream";
import { rom } from "../../../main";
import { Http2ServerResponse } from "http2";
import { basename } from "path";

/**
 * Consts denote what variable names to look for in template (replaced with passed in data)
 */
const DIR_VAR = "$dir"; //directory
const LIST_VAR = "$lst"; //file list
const TEMPLATE_PATH = "src/assets/templates/index/index.html"


export function BuildIndexPage(directory:string, files:string[], res:Http2ServerResponse): void {
    let currentLocation = basename(directory);

    const rl = createInterface({
        input: rom.readStreamSync(TEMPLATE_PATH)
    })

    
    rl.on('line', function(line): void {
        if(line.includes("$lst")) {
            //special behavior for list
            for(let i = 0; i < files.length; i++) {
                res.write(`\t<a href="${currentLocation}/${files[i]}">${files[i]}</a><br>\n`);
            }
            // res.end();
        } else {
            //replace vars
            line = line.replace(/\$dir/g, directory);
            res.write(line);
        }
    })

    rl.on('close', function() {
        res.end();
    })
}