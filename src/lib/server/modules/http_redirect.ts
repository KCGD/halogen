

/**
 * This module is responsible for handling base redirects (eg: http --> https)
 */

import { Log } from "../../util/debug";
import { Request } from "../Request";
import { HalogenModule, Next } from "../halogenModule";


function HttpRedirect(request:Request, next?:Next): void {
    if(request.server.redirect) {
        let host:string | undefined = request.req.headers.host;

        //check if host is defined
        if(host) {
            request.res.writeHead(302, {
                'location': request.server.redirect.uri.replace("$host", host).replace("$path", request.req.url),
                'accept-encoding': 'text/html'
                
            });
            //RESUME HERE: resolve issue where http redirect sometimes downloads a file?
            request.res.end("redirect");
            console.log("redirecteddd!!!");
        } else {
            request.res.writeHead(400);
            request.res.end("400 - Bad request (no hostname)");
        }
    } else {
        if(next) {
            next(request);
        }
    }
}

export default new HalogenModule(HttpRedirect, {isSource: false, isSync: false});