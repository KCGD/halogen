import { connect } from "http2";
import { Request } from "./Request";
import * as http from 'http';

//RESUME HERE: http.request throws TypeError [ERR_INVALID_HTTP_TOKEN]: Header name must be a valid HTTP token [":method"]

export function Forward(request:Request, endpoint:string): void {
    //modify forwarded headers to not interfere with forward
    let fwdHeaders = {...request.req.headers};
    delete fwdHeaders[":path"];
    delete fwdHeaders[":scheme"];
    delete fwdHeaders['host'];
    console.log(fwdHeaders);

    // Parse the endpoint URL to use in the options
    const url = new URL(endpoint);

    // Set up options for the forwarded request
    const options = {
        hostname: url.hostname,
        port: url.port,
        path: url.pathname,
        method: request.req.method,
        headers: fwdHeaders,
    };

    // Make the forwarded request using the HTTP/1.x module
    const req = http.request(options, (res) => {
        // Handle the response here, similar to your original approach
        request.res.writeHead(res.statusCode || 200, res.headers);
        res.pipe(request.res);
    });

    req.end();
}