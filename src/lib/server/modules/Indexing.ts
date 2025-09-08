/**
 * Module handles directory indexing
 */

import { join, normalize, parse, relative } from "path";
import { Request } from "../Request";
import { HalogenModule, Next } from "../halogenModule";
import { readdirSync, statSync } from "fs";
import { BuildIndexPage } from "../../builders/index/indexBuilder";


function Indexing(request:Request, next?:Next): void {
    request.timings.push(["Indexing", new Date()]);
    //forward if no site specified (cannot determine indexing rules)
    if(!request.site || !request.site.AllowIndexing) {
        (next)? next(request) : null;
    } else {
        let root:string = join(request.server.root, "www", request.site.name, "root");
        
        /**
         * Check if target is a directory. If not, forward
         */
        if(!statSync(join(root, decodeURI(request.explicitHeaders.pathname))).isDirectory()) {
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
                    if(!relative(parse(indexPath).dir, request.explicitHeaders.pathname).startsWith("..")) {
                        indexingAllowed = true;
                    }
                } else {
                    /**
                     * Absolute path specified, must be exact match
                     */
                    if(normalize(request.explicitHeaders.pathname) === normalize(indexPath)) {
                        indexingAllowed = true;
                    }
                }
            }

            /**
             * Proceed based on indexingAllowed boolean
             */
            if(indexingAllowed) {
                request.res.writeHead(200);
                BuildIndexPage(request.explicitHeaders.pathname, readdirSync(join(root, request.explicitHeaders.pathname)), request);

                //reveiw this one
                request.logger({
                    "host": request.explicitHeaders.host,
                    "ip": request.explicitHeaders.ip,
                    "request": request.explicitHeaders.url,
                    "resbytes": request.res.writableLength.toString(),
                    "rescode": "200",
                    "useragent": request.explicitHeaders.useragent
                })
            } else {
                (next)? next(request) : null;
            }
        }
    }
}

export default new HalogenModule(Indexing, {isSource: false, isSync: false, name: "Index Page"});