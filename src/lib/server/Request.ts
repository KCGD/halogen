import { Http2ServerRequest, Http2ServerResponse } from "http2";
import { Stream } from "stream";
import { Server } from "../config2/halogenConfig";
import { SiteConfig } from "../config2/siteConfig";
import { StreamTransformer } from "../streamTransform/streamTransform";
import start from "./transformers/start";
import { logFormatInfo } from "../util/logFormatter";
import { IncomingMessage, ServerResponse } from "http";

type Range = {
    start:number;
    end:number;
}

interface LogFunction {(info:logFormatInfo): void}

export type ExplicitHeaders = {
    url: string;
    host: string | undefined;
    scheme: string;
    ip: string | undefined;
    useragent: string | undefined;
}

export class Request {
    req: Http2ServerRequest | IncomingMessage;
    res: Http2ServerResponse | ServerResponse<IncomingMessage>;
    server: Server;
    range: Range;
    site: SiteConfig | undefined;
    streams: {[key:string]: Stream};
    streamTransformers: StreamTransformer[];
    statusCode:number;
    logger: LogFunction;
    explicitHeaders: ExplicitHeaders

    constructor(explicitHeaders: ExplicitHeaders, request:Http2ServerRequest | IncomingMessage, response: Http2ServerResponse | ServerResponse<IncomingMessage>, srv:Server, logger:LogFunction) {
        this.explicitHeaders = explicitHeaders;
        this.req = request;
        this.res = response;
        this.server = srv;
        this.streams = {};
        this.streamTransformers = [] as StreamTransformer[];
        this.statusCode = 0;
        this.logger = logger;
        this.range = {
            start:0,
            end:0
        }

        //initialize default stream
        this.streams["main"] = new Stream();

        //initialize default transformer
        this.streamTransformers.push(start);
    }

    //create stream
    public createStream(name:string): Stream {
        this.streams[name] = new Stream();
        return this.streams[name];
    }

    //setter for site config. Does not include in constructor. Sitemap is made in core
    public setSite(config:SiteConfig): void {
        this.site = config;
    }
}