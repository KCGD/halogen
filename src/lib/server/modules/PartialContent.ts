import { createReadStream, statSync } from "fs";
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

// Define constants
const CHUNK_SIZE:number = 1024 * 1000;

function PartialContent(request:Request, next?:Next): void {
    let out = request.createStream(RESPONSE_DATA_STREAM_NAME);
    let range = request.req.headers['range'];

    //ignore is safe. Site has been confirmed to exist by this point
    //@ts-ignore
    let path = join(request.server.root, "www", request.site.name, request.site.root, decodeURI(request.explicitHeaders.url));

    //get file stats
    let stats = statSync(path);

    if(!range) {
        /**
         * Range header not specified, specify entire file and set code as 200
         */
        request.res.appendHeader('Accept-Ranges', "bytes");
        request.res.appendHeader('Content-Range', `bytes ${0}-${stats.size-1}/${stats.size}`);
        request.res.appendHeader('Content-Length', String(stats.size));
        request.statusCode = 200;

        //start readstream of whole file
        request.res.writeHead(200);
        createReadStream(path).pipe(request.res);
        
        request.logger({
            "host": request.explicitHeaders.host,
            "ip": request.explicitHeaders.ip,
            "request": decodeURI(request.explicitHeaders.url),
            "resbytes": String(stats.size),
            "rescode": "200",
            "useragent": request.explicitHeaders.useragent
        })
    } else {
        /**
         * Range present. Parse and set code as 206
         */

        //remove bytes prefix and split by "-"
        let array = range.split(/bytes=([0-9]*)-([0-9]*)/);

        //store starting byte
        let start = parseInt(array[1]);

        //if no end present, sebd total size of file
        //Total size is total-1 due to start byte being 0
        //stat size returns the size (from fs.statSync)
        let end = parseInt(array[2]);

        /**
         * Begin the black magic that is partial content header generation
         */
        if(!isNaN(start) && isNaN(end)) {
            end = stats.size-1;
        }

        else if(isNaN(start) && !isNaN(end)) {
            start = stats.size - end;
            end = stats.size - 1;
        }

        else {
            start = isNaN(start)? 0 : start;
            end = isNaN(end)? (stats.size-1) : end;
        }

        //log next and request


        //append headers
        request.res.appendHeader('Accept-Ranges', "bytes");
        request.res.appendHeader('Content-Range', `bytes ${start}-${end}/${stats.size}`);
        request.res.appendHeader('Content-Length', String(start == end? 0 : (end - start + 1)));
        request.res.appendHeader('Cache-Control', 'no-cache'); //disable cache for partial responses
        request.res.appendHeader('Connection', "keep-alive");
        request.statusCode = 206;

        //serve content to stream
        //FIX: createStream uses internal stream which isnt compatible with readStreams, use writeableStream instead
        //console.log(`partial: ${start}-${end}`);

        //temporary end - THIS WORKS????
        //problem is in the transformer???
        //what??????
        request.res.writeHead(206);
        createReadStream(path, {start: start, end: end}).pipe(request.res);
        
        request.logger({
            "host": request.explicitHeaders.host,
            "ip": request.explicitHeaders.ip,
            "request": decodeURI(request.explicitHeaders.url),
            "resbytes": String(start == end? 0 : (end - start + 1)),
            "rescode": "206",
            "useragent": request.explicitHeaders.useragent
        })
    }

    /**
     * Forward request
     */
    //next? next(request) : null;
}

export default new HalogenModule(PartialContent, {isSource: false, isSync: false});