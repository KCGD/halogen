/**
 * Module handles directory indexing
 */

import { join, normalize, parse, relative } from "path";
import { Request } from "../Request";
import { HalogenModule, Next } from "../halogenModule";
import { statSync } from "fs";


function Indexing(request:Request, next?:Next): void {
    //forward if no site specified (cannot determine indexing rules)
    if(!request.site || !request.site.AllowIndexing) {
        console.log(`[FROM INDEXING]: No site or no AllowIndexing property in site config`);
        (next)? next(request) : null;
    } else {
        let root:string = join(request.server.root, "www", request.site.name, "root");
        
        /**
         * Check if target is a directory. If not, forward
         */
        if(!statSync(join(root, request.req.url)).isDirectory()) {
            (next)? next(request) : null;
        } else {
            /**
             * Compare request path against allowed indexes
             */
            let allowedIndexPaths = request.site.AllowIndexing;
            let indexingAllowed:boolean = false;
            for(let i = 0; i < allowedIndexPaths.length; i++) {
                let indexPath:string = allowedIndexPaths[i];
                if(parse(indexPath).base === '*') {
                    /**
                     * Wildcard match, approve based on sub directory
                     */
                    console.log(`${indexPath} vs ${request.req.url}`);
                    if(!relative(parse(indexPath).dir, request.req.url).startsWith("..")) {
                        indexingAllowed = true;
                        console.log(`[INDEXING]: Allowed (is subdirectory): ${request.req.url} of ${parse(indexPath).dir}`);
                    }
                } else {
                    /**
                     * Absolute path specified, must be exact match
                     */
                    if(normalize(request.req.url) === normalize(indexPath)) {
                        indexingAllowed = true;
                        console.log(`[INDEXING]: Allowed (exact match): ${normalize(request.req.url)} of ${normalize(indexPath)}`);
                    }
                }
            }

            /**
             * Proceed based on indexingAllowed boolean
             */
            if(indexingAllowed) {
                request.res.writeHead(200);
                request.res.end("Indexing allowed!");
            } else {
                console.log(`[INDEXING]: No matches for: ${request.req.url}`);
                (next)? next(request) : null;
            }
        }
    }
}

export default new HalogenModule(Indexing, {isSource: false, isSync: false});