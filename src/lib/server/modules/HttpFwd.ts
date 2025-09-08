

/**
 * This module is responsible for handling internal redirects (http --> http)
 */

import { IncomingMessage, ServerResponse } from "http";
import HttpProxy, { ServerOptions } from 'http-proxy';
import { Http2ServerRequest, Http2ServerResponse } from "http2";
import Http2Proxy from 'http2-proxy';
import { join, normalize, relative, sep } from "path";
import { Request } from "../Request";
import { HalogenModule, Next } from "../halogenModule";

const PROXY_TIMEOUT_MS = 60*1000;

function HttpFwd(request:Request, next?:Next): void {
    request.timings.push(["HttpFwd", new Date()]);
    if(request.explicitHeaders.host && request.site) {

        //check if site supports redirecting
        if(!request.site.forwards) {
            (next)? next(request) : null;
        } else {
            let fwds:string[] = Object.keys(request.site.forwards);
            let doingFwd:boolean = false;
            for(let i = 0; i < fwds.length; i++) {
                if((normalize(request.explicitHeaders.url).startsWith(normalize(fwds[i])) || normalize(fwds[i]) === '*') && !doingFwd) {
                    //forward match found
                    //url is registered to have a forward.
                    doingFwd = true;
                    let fwdUrl = new URL(request.site.forwards[fwds[i]]);

                    //modify url header relative to api path
                    let relativeUrl = join(sep, relative(fwds[i], request.explicitHeaders.url));

                    // determine protocol of forward url
                    let fwd_protocol:  "https" | undefined = (fwdUrl.protocol === "https:")
                        ? "https"
                        : undefined;

                    //switch based on http version
                    if(request.req.httpVersionMajor === 2) {
                        /**
                         * Http 2.x request
                         */
                        //apply the proxy
                        Http2Proxy.web(request.req as Http2ServerRequest, request.res as Http2ServerResponse, ({
                            "hostname": fwdUrl.hostname,
                            "port": parseInt(fwdUrl.port),
                            "path": encodeURI(join(fwdUrl.pathname, (relativeUrl))),
                            "proxyTimeout": PROXY_TIMEOUT_MS,
                            "protocol": fwd_protocol,
                        }), (err) => {
                            if(err) {
                                request.res.writeHead(500);
                                request.res.end(`Error 500 - Internal forward failed: ${String(err)}`);
                                request.logger({
                                    "forward": fwdUrl.toString(),
                                    "host": request.explicitHeaders.host,
                                    "ip": request.explicitHeaders.ip,
                                    "request": request.explicitHeaders.url,
                                    "resbytes": "0",
                                    "rescode": "FORWARD_FAILED",
                                    "useragent": request.explicitHeaders.useragent
                                })
                                return;
                            }
                        })
                    } else {
                        /**
                         * Http 1.x request
                         */
                        HttpProxy.createProxy().web(request.req as IncomingMessage, request.res as ServerResponse<IncomingMessage>, {
                            "target": encodeURI(`${fwdUrl.protocol}//${fwdUrl.hostname}:${fwdUrl.port}${relativeUrl}`),
                            "ignorePath": true,
                            "timeout": PROXY_TIMEOUT_MS,
                            "protocolRewrite": fwd_protocol
                        } as ServerOptions, (err) => {
                            request.res.writeHead(500);
                            request.res.end(`Error 500 - Internal forward failed: ${String(err)}`);
                            request.logger({
                                "forward": fwdUrl.toString(),
                                "host": request.explicitHeaders.host,
                                "ip": request.explicitHeaders.ip,
                                "request": request.explicitHeaders.url,
                                "resbytes": "0",
                                "rescode": "FORWARD_FAILED",
                                "useragent": request.explicitHeaders.useragent
                            })
                            return; 
                        })
                    }

                    request.logger({
                        "forward": fwdUrl.toString(),
                        "host": request.explicitHeaders.host,
                        "ip": request.explicitHeaders.ip,
                        "request": request.explicitHeaders.url,
                        "resbytes": "0",
                        "rescode": "FORWARDED",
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


export default new HalogenModule(HttpFwd, {isSource: false, isSync: false, name: "Http Forward"});