

/**
 * This module is responsible for handling internal redirects (http --> http)
 */

import { SiteConfig } from "../../config2/siteConfig";
import { Forward } from "../Forward";
import { Request } from "../Request";
import { hostnameMap } from "../core";
import { HalogenModule, Next } from "../halogenModule";
import proxy from 'http2-proxy'


function HttpFwd(request:Request, next?:Next): void {
    if(request.req.headers[':authority'] && hostnameMap[request.req.headers[':authority']]) {
        let site:SiteConfig = hostnameMap[request.req.headers[':authority']];

        //check if site supports redirecting
        if(!site.forwards) {
            (next)? next(request) : null;
        } else {
            if(!site.forwards[request.req.url]) {
                //url is not registered for a redirect
                (next)? next(request) : null;
            } else {
                //url is registered to have a forward.
                proxy.web(request.req, request.res, ({
                    "hostname": "google.com",
                    "port":443
                }))
            }
        }
    } else {
        // no hostname or hostname not mapped to a site
        request.res.writeHead(400);
        request.res.end("400 Bad request - no hostname or hostname not registered");
    }
}


export default new HalogenModule(HttpFwd, {isSource: false, isSync: false});