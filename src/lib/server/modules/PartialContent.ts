import { statSync } from "fs";
import { Request } from "../Request";
import { RESPONSE_DATA_STREAM_NAME } from "../core";
import { HalogenModule, Next } from "../halogenModule";
import { join } from "path";

/**
 * This module handles reading the file off of the webroot. Handles partial content as well.
 * 
 * By now, file is proven to exist and be accessable, and MIME headers are resolved.
 */

//FOLLOW: https://medium.com/the-curious-noob/streaming-206-partial-content-and-vainilla-nodejs-part-iii-final-6272ba409686

function PartialContent(request:Request, next?:Next): void {
    let out = request.createStream(RESPONSE_DATA_STREAM_NAME);
    let range = request.req.headers['range'];

    //ignore is safe. Site has been confirmed to exist by this point
    //@ts-ignore
    let path = join(request.server.root, "www", request.site.name, request.site.root, request.req.url);

    //get file stats
    let stats = statSync(path);

    if(!range) {
        request.range.start = 0;
        request.range.end = stats.size;
        request.statusCode = 200;
    } else {

    }
}

export default new HalogenModule(PartialContent, {isSource: false, isSync: false});