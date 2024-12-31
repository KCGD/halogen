

/**
 * This module is responsible for handling base redirects (eg: http --> https)
 */

import { Log } from "../../util/debug";
import { Request } from "../Request";
import { HalogenModule, Next } from "../halogenModule";


function HttpRedirect(request:Request, next?:Next): void {
    if(request.server.redirect) {
        let host:string | undefined = request.req.headers.host;

        /******************
                ISSUE
        ******************/
       //On redirect, 'accept-encoding' is always set to 'text/html'. This probably gets redefined later in the pipeline but it should be done explicitly
       //request is never explicitly ended?
       //make own module ?

        //check if host is defined
        if(host) {
            request.res.writeHead(302, {
                'location': request.server.redirect.uri.replace("$host", host).replace("$path", request.req.url),
                'accept-encoding': 'text/html'
                
            });
            request.logger({"host": host, "rescode": "302", "request": request.req.url, "resbytes": "0", "useragent": request.req.headers["user-agent"]});
        } else {
            request.res.writeHead(400);
            request.res.end("400 - Bad request (no hostname)");
            request.logger({"host": host, "rescode": "400", "request": request.req.url, "resbytes": "0", "useragent": request.req.headers["user-agent"]});
        }
    } else {
        (next)? next(request):null;
    }
}


export default new HalogenModule(HttpRedirect, {isSource: false, isSync: false});