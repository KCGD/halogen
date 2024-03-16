

/**
 * This module is responsible for handling internal redirects (http --> http)
 */

import { SiteConfig } from "../../config2/siteConfig";
import { Forward } from "../Forward";
import { Request } from "../Request";
import { hostnameMap } from "../core";
import { HalogenModule, Next } from "../halogenModule";


function HttpFwd(request:Request, next?:Next): void {
    if(request.req.headers[':authority'] && hostnameMap[request.req.headers[':authority']]) {
        let site:SiteConfig = hostnameMap[request.req.headers[':authority']];

        //check if site supports redirecting
        console.log(request.req.url);
        console.log(site.forwards);
        if(!site.forwards) {
            (next)? next(request) : null;
        } else {
            if(!site.forwards[request.req.url]) {
                //url is not registered for a redirect
                (next)? next(request) : null;
            } else {
                //url is registered to have a forward.
                Forward(request, site.forwards[request.req.url]);
            }
        }
    } else {
        // no hostname or hostname not mapped to a site
        request.res.writeHead(400);
        request.res.end("400 Bad request - no hostname or hostname not registered");
    }
}


export default new HalogenModule(HttpFwd, {isSource: false, isSync: false});