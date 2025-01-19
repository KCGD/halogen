

/**
 * This module is responsible for handling internal redirects (http --> http)
 */

import { join, normalize, relative, sep } from "path";
import { SiteConfig } from "../../config2/siteConfig";
import { Request } from "../Request";
import { hostnameMap } from "../core";
import { HalogenModule, Next } from "../halogenModule";
import Http2Proxy from 'http2-proxy'
import HttpProxy, { ServerOptions } from 'http-proxy';
import { Http2ServerRequest, Http2ServerResponse } from "http2";
import { IncomingMessage, ServerResponse } from "http";


function HttpFwd(request:Request, next?:Next): void {
    if(request.explicitHeaders.host && request.site) {

        //check if site supports redirecting
        if(!request.site.forwards) {
            (next)? next(request) : null;
        } else {
            let fwds:string[] = Object.keys(request.site.forwards);
            let doingFwd:boolean = false;
            for(let i = 0; i < fwds.length; i++) {
                if(normalize(request.explicitHeaders.url).startsWith(normalize(fwds[i])) && !doingFwd) {
                    //forward match found
                    //url is registered to have a forward.
                    doingFwd = true;
                    let fwdUrl = new URL(request.site.forwards[fwds[i]]);

                    //modify url header relative to api path
                    let relativeUrl = join(sep, relative(fwds[i], request.explicitHeaders.url));
                    console.log(fwds[i], request.explicitHeaders.url);

                    //switch based on http version
                    if(request.req.httpVersionMajor === 2) {
                        /**
                         * Http 2.x request
                         */
                        console.log("http2 proxy", join(fwdUrl.pathname, relativeUrl));
                        //apply the proxy
                        Http2Proxy.web(request.req as Http2ServerRequest, request.res as Http2ServerResponse, ({
                            "hostname": fwdUrl.hostname,
                            "port": parseInt(fwdUrl.port),
                            "path": join(fwdUrl.pathname, relativeUrl)
                        }))
                    } else {
                        /**
                         * Http 1.x request
                         */
                        console.log("http1 proxy", `${fwdUrl.protocol}//${fwdUrl.hostname}:${fwdUrl.port}${relativeUrl}`);
                        HttpProxy.createProxy().web(request.req as IncomingMessage, request.res as ServerResponse<IncomingMessage>, {
                            "target": `${fwdUrl.protocol}//${fwdUrl.hostname}:${fwdUrl.port}${relativeUrl}`,
                            "ignorePath": true
                        } as ServerOptions)
                    }

                    request.logger({
                        "forward": fwdUrl.toString(),
                        "host": request.explicitHeaders.host,
                        "ip": request.explicitHeaders.ip,
                        "request": request.explicitHeaders.url,
                        "resbytes": "0",
                        "rescode": "200",
                        "useragent": request.explicitHeaders.useragent
                    })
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

        request.logger({
            "host": request.explicitHeaders.host,
            "ip": request.explicitHeaders.ip,
            "request": request.explicitHeaders.url,
            "resbytes": "0",
            "rescode": "400",
            "useragent": request.explicitHeaders.useragent
        })
    }
}


export default new HalogenModule(HttpFwd, {isSource: false, isSync: false});