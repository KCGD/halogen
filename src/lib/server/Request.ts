import { Http2ServerRequest, Http2ServerResponse } from "http2";
import { Stream } from "stream";

export class Request {
    req: Http2ServerRequest;
    res: Http2ServerResponse;
    streams: {[key:string]: Stream};

    constructor(request:Http2ServerRequest, response: Http2ServerResponse) {
        this.req = request;
        this.res = response;
        this.streams = {};
    }

    //create stream
    public createStream(name:string): void {
        this.streams[name] = new Stream();
    }
}