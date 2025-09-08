/**
 * This module is responsible for handling base redirects (eg: http --> https)
 */

import { Request } from "../Request";
import { HalogenModule, Next } from "../halogenModule";


//rate limit table
type accessTime = {count:number; startTime: number};
let limitCounter:{[key:string]: accessTime} = {};


function RateLimit(request:Request, next?:Next): void {
    request.timings.push(["RateLimit", new Date()]);
    //skip if ratelimiting not enabled
    if(!request.server.ratelimit) {
        (next)? next(request) : null;
    }

    else {
        const IP:string | null = request.req.socket.remoteAddress || null;
        const useragent:string = request.req.headers['user-agent'] || 'unknown';
        const hostname:string = request.req.headers['host'] || 'unknown';
        const resource:string = request.explicitHeaders.pathname || 'unknown';

        //verify existance of nessicary fields (ip/hostname)
        if(!IP) {
            request.res.writeHead(400);
            request.res.end(`400 - Bad request (no IP)`);
            request.logger({
                "host": hostname,
                "ip": undefined,
                "request": request.explicitHeaders.url,
                "resbytes": "0",
                "rescode": "400",
                "useragent": request.explicitHeaders.useragent
            })
            return;
        }

        //define agent string (ip-userAgent-hostname-resourcePath)
        let agent:string = `${IP}-${useragent}-${hostname}-${resource}`;

        //if limit counter exist, process, else increment and forward
        if(limitCounter[agent]) {
            //if difference between now and start is within window
            if(Date.now() - limitCounter[agent].startTime < parseFloat(request.server.ratelimit?.window)) {
                //if count is over limit
                if(limitCounter[agent].count > parseInt(request.server.ratelimit.limit)) {
                    //429 too many requests
                    limitCounter[agent].count++;
                    request.res.writeHead(429);
                    request.res.end("429 - Too many requests");

                    request.logger({
                        "host": hostname,
                        "ip": request.explicitHeaders.ip,
                        "request": request.explicitHeaders.url,
                        "resbytes": "0",
                        "rescode": "429",
                        "useragent": request.explicitHeaders.useragent
                    })
                } else {
                    //requests are under limit - allow request
                    limitCounter[agent].count++;
                    (next)? next(request) : null;
                }
            } else {
                //request is out of window - reset counter and allow request
                limitCounter[agent] = {count:1, startTime: Date.now()};
                (next)? next(request) : null;
            }
        //limit counter doesnt exist for this key. create it and approve
        } else {
            limitCounter[agent] = {count:1, startTime: Date.now()};
            (next)? next(request) : null;
        }
    }
}


export default new HalogenModule(RateLimit, {isSource: false, isSync: true, name: "Rate Limit"});