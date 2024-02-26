import { Http2ServerRequest, Http2ServerResponse } from "http2";
import { Stream } from "stream";
import { Server } from "../config2/halogenConfig";

export class Request {
    req: Http2ServerRequest;
    res: Http2ServerResponse;
    server: Server;
    streams: {[key:string]: Stream};

    constructor(request:Http2ServerRequest, response: Http2ServerResponse, srv:Server) {
        this.req = request;
        this.res = response;
        this.server = srv;
        this.streams = {};

        //initialize default stream
        this.streams["main"] = new Stream();
    }

    //create stream
    public createStream(name:string): void {
        this.streams[name] = new Stream();
    }
}