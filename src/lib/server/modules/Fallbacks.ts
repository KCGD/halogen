/**
 * This module is responsible for handling HSTS headers (specified in server conf)
 */
import { join, normalize } from "path";
import { Request } from "../Request";
import { terminate } from "../core";
import { HalogenModule, Next } from "../halogenModule";
import { existsSync } from "fs";

function Fallbacks(request: Request, next?: Next): void {
    if(typeof request.site === "undefined") {
        return terminate(request, 400);
    }

    // continue immidiately if no fallbacks defined for site
    if(typeof request.site.fallbacks === "undefined") {
        return next && next(request);
    }

    let path = join(
		request.server.root,
		"www",
		request.site.name,
		request.site.root,
		request.explicitHeaders.pathname
	);

    // forward immidiately if path exist
    if(existsSync(path)) {
        return next && next(request);
    }

    // match against fallbacks
    let match: string | null = null;
    for(const _key of Object.keys(request.site.fallbacks)) {
        const key = normalize(_key);

        // match wildcard immidiately
        if(key === '*') {
            match = key;
            break;
        }

        // match extended
        if(key.endsWith('*') && request.explicitHeaders.pathname.startsWith(key)) {
            match = key;
            break;
        }

        // direct match
        if(request.explicitHeaders.pathname === key) {
            match = key;
            break;
        }
    }

    // if no match found, forward
    if(match === null) {
        return next && next(request);
    }

    // else replace pathname
    request.explicitHeaders.pathname = request.site.fallbacks[match];
    return next && next(request);
}

export default new HalogenModule(Fallbacks, { isSource: false, isSync: false, name: "HSTS" });
