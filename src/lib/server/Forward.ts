import * as http2 from "http2";
import { Request } from "./Request";
import * as http from 'http';
import * as https from 'https';

//RESUME HERE: http.request throws TypeError [ERR_INVALID_HTTP_TOKEN]: Header name must be a valid HTTP token [":method"]

export function Forward(request:Request, endpoint:string): void {
    let hostname:string;
    let port:string;
    let protocol:string;

    try {
        let url = new URL(endpoint);
        hostname = url.hostname;
        port = url.port;
        protocol = url.protocol;
    } catch (e) {
        request.res.writeHead(400);
        request.res.end("400 Bad request - Malformed url");
        console.log(e);
        return;
    }

    let options:https.RequestOptions | http.RequestOptions = {
        hostname: hostname,
        port: port,
        path: request.req.url,
        method: request.req.method,
        headers: request.req.headers,
    };
    console.log(options);

    let proxy = ((protocol === "https:" || protocol === "wss:")? https : http).request(options, (res) => {
        let code = (res.statusCode)? res.statusCode : 200;
        request.res.writeHead(code, res.headers);
        res.pipe(request.res, {
            'end':true
        });
    })

    request.req.pipe(proxy, {
        'end': true
    })
}