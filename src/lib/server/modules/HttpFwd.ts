

/**
 * This module is responsible for handling internal redirects (http --> http)
 */

import { join, normalize, relative, sep } from "path";
import { SiteConfig } from "../../config2/siteConfig";
import { Request } from "../Request";
import { hostnameMap } from "../core";
import { HalogenModule, Next } from "../halogenModule";
import proxy from 'http2-proxy'


function HttpFwd(request:Request, next?:Next): void {
    if(request.req.headers[':authority'] && request.site) {

        //check if site supports redirecting
        if(!request.site.forwards) {
            (next)? next(request) : null;
        } else {
            let fwds:string[] = Object.keys(request.site.forwards);
            let doingFwd:boolean = false;
            for(let i = 0; i < fwds.length; i++) {
                if(normalize(request.req.url).startsWith(normalize(fwds[i])) && !doingFwd) {
                    //forward match found
                    //url is registered to have a forward.
                    doingFwd = true;
                    let fwdUrl = new URL(request.site.forwards[fwds[i]]);

                    //modify url header relative to api path
                    request.req.url = join(sep, relative(fwds[i], request.req.url));

                    //apply the proxy
                    console.log("forward web");
                    proxy.web(request.req, request.res, ({
                        "hostname": fwdUrl.hostname,
                        "port": parseInt(fwdUrl.port),
                        "path": join(fwdUrl.pathname, request.req.url)
                    }))
                }
            }
            
            //if forward not initialized, passthrough
            if(!doingFwd) {
                //url is not registered for a redirect
                (next)? next(request) : null;
            }
        }
    } else {
        // no hostname or hostname not mapped to a site
        request.res.writeHead(400);
        request.res.end("400 Bad request - no hostname or hostname not registered");
    }
}


export default new HalogenModule(HttpFwd, {isSource: false, isSync: false});