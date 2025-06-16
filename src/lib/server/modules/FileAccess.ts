import { existsSync } from "fs";
import { Request } from "../Request";
import { HalogenModule, Next } from "../halogenModule";
import { isAbsolute, join, relative } from "path";
import { TEMP_Serve401, TEMP_Serve404 } from "../core";
import { Contains, GetPerms } from "../../fsUtil/access";

/**
 * WORKFLOW:
 *  file exists? [404 / continue]
 *  halogen can access file? [401 / continue]
 *  file is in site's scope? [404 / continue] [IRRELEVANT, SITE FACTORS INTO PATH]
 *  other (like cookie / session)
 *  continue
 * 
 *  for pages: have halogen have a set of default pages (it works / 404 / 401, etc)
 *  sites can provide overrides for these pages to server their own, otherwise defaults to halogen's pages
 */
function FileAccess(request:Request, next?:Next): void {
    request.timings.push(["FileAccess", new Date()]);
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

        //check if path exists
        if(!existsSync(path)) {
            //console.log(path);
            //path doesnt exist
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

        //check if accessable
        else if(!Contains(GetPerms(path), ['r'])) {
            //halogen not allowed to read resource
            TEMP_Serve401(request);
            request.logger({
                "host": request.explicitHeaders.host,
                "ip": request.explicitHeaders.ip,
                "request": decodeURI(request.explicitHeaders.url),
                "resbytes": "0",
                "rescode": "401",
                "useragent": request.explicitHeaders.useragent
            })
        }

        // EMERGENCY FIX: Brute protection against relative path attacks
        else if(relative(request.server.root, path).includes("..")) {
            TEMP_Serve401(request);
            request.logger({
                "host": request.explicitHeaders.host,
                "ip": request.explicitHeaders.ip,
                "request": decodeURI(request.explicitHeaders.url),
                "resbytes": "0",
                "rescode": "401 - ATTACK",
                "useragent": request.explicitHeaders.useragent
            });
        }

        //path is good
        else {
            (next)? next(request) : null;
        }
    }
}


export default new HalogenModule(FileAccess, {'isSource': false, 'isSync':false});