import { isAbsolute, join } from "path";
import { HalogenModule, Next } from "../halogenModule";
import { Request } from "../Request";
import { TEMP_Serve401, TEMP_Serve404 } from "../core";

function RelativePathProtect(request:Request, next?:Next): void {
    request.timings.push(["RelativePathProtection", new Date()]);
    //site must be registered in sever to access files. 
    if(!request.site) {
        TEMP_Serve404(request);
        request.logger({
            "host": request.explicitHeaders.host,
            "ip": request.explicitHeaders.ip,
            "request": decodeURI(request.explicitHeaders.url),
            "resbytes": "0",
            "rescode": "404",
            "useragent": request.explicitHeaders.useragent
        })
    }

    else {
        //generate path and check for existance
        let path:string;
        //split based on if site specifies absolute root or not. if not absolute, join with: server root, www, site name, [site relative root]

        if(isAbsolute(request.site.root)) {
            //is absolute, join request url to site root
            path = join(request.site.root, decodeURI(request.explicitHeaders.pathname));
        } else {
            //is relative
            //join request url with generated root
            path = join(request.server.root, "www", request.site.name, request.site.root, decodeURI(request.explicitHeaders.pathname));
        }

        if(!path.startsWith(request.server.root)) {
            TEMP_Serve401(request);
            request.logger({
                "host": request.explicitHeaders.host,
                "ip": request.explicitHeaders.ip,
                "request": decodeURI(request.explicitHeaders.url),
                "resbytes": "0",
                "rescode": "401 - ATTACK",
                "useragent": request.explicitHeaders.useragent
            });
        } else {
            // path contained in server root
            (next)? next(request) : null;
        }
    }
}

export default new HalogenModule(RelativePathProtect, {'isSource': false, 'isSync':false, name: "Path protection"});