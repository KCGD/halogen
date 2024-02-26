/**
 * This module is responsible for handling base redirects (eg: http --> https)
 */

import { Request } from "../Request";
import { HalogenModule, Next } from "../halogenModule";

//rate limit table
let limitCounter:{[key:string]: string} = {};

function RateLimit(request:Request, next?:Next): void {
    //skip if ratelimiting not enabled
    if(!request.server.ratelimit) {
        if(next) {
            next(request);
        }
    }
    const IP:string = request.req.socket.remoteAddress || '';
    const useragent:string = request.req.headers['user-agent'] || '';
    const hostname:string = request.req.headers['host'] || '';

    //verify existance of nessicary fields (ip/hostname)
    if(IP === '') {
        request.res.writeHead(400);
        request.res.end(`400 - Bad request (no IP)`);
        return;
    }

    //RESUME - Create reate limiting functionality
}


export default new HalogenModule(RateLimit, {isSource: false, isSync: true});