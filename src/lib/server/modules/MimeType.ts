/**
 * Module handles mime-type (content-type header)
 */

import { Request } from "../Request";
import { HalogenModule, Next } from "../halogenModule";

import * as mime from 'mime-types';

function MimeType(request:Request, next?:Next): void {
    console.log(request.res.getHeaders());
    console.log('-----------------------------');

    /**
     * get mime type
     */
    let mimeheader = mime.contentType(request.req.url.toString());

    /**
     * Check if header found, otherwise leave blank
     */
    if(!mimeheader) {
        (next)? next(request) : null;
    } else if(!request.res.getHeaderNames().includes('content-type')){
        request.res.appendHeader('content-type', mimeheader);
        console.log(request.res.getHeaders());
        (next)? next(request) : null;
    } else {
        console.log(request.res.getHeaders());
        (next)? next(request) : null;
    }
}

export default new HalogenModule(MimeType, {isSource: false, isSync: false});