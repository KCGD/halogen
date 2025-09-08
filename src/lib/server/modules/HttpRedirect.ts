

/**
 * This module is responsible for handling base redirects (eg: http --> https)
 */

import { Request } from "../Request";
import { HalogenModule, Next } from "../halogenModule";


function HttpRedirect(request:Request, next?:Next): void {
    request.timings.push(["Http2Https", new Date()]);

    let host:string | undefined = request.explicitHeaders.host;

    // fail if no hostname provided
    if(!host) {
        request.res.writeHead(400);
        request.res.end("400 - Bad request (no hostname)");

        request.logger({
            host: host,
            ip: request.explicitHeaders.ip,
            request: request.explicitHeaders.url,
            resbytes: "0",
            rescode: "400",
            useragent: request.explicitHeaders.useragent
        });

        return;
    }

    // see if host is excluded
    let host_excluded = request.server.redirect?.exclude_hostnames?.includes(host);
    
    if(request.server.redirect && !host_excluded) {
        /******************
                ISSUE
        ******************/
       //On redirect, 'accept-encoding' is always set to 'text/html'. This probably gets redefined later in the pipeline but it should be done explicitly
       //request is never explicitly ended?
       //make own module ?

        let newurl = request.server.redirect.uri.replace("$host", host).replace("$path", request.explicitHeaders.url);
        request.res.writeHead(302, {
            'location': newurl,
            'accept-encoding': 'text/html'
        });
        request.res.end();

        //log redirection
        request.logger({
            "forward": newurl,
            "host": host,
            "ip": request.explicitHeaders.ip,
            "request": request.explicitHeaders.url,
            "resbytes": "0",
            "rescode": "302",
            "useragent": request.explicitHeaders.useragent
        })
    } else {
        (next)? next(request):null;
    }
}


export default new HalogenModule(HttpRedirect, {isSource: false, isSync: false, name: "Http Redirect"});