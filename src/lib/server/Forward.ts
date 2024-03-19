import * as http2 from "http2";
import { Request } from "./Request";
import * as http from 'http';
import * as https from 'https';

//RESUME HERE: http.request throws TypeError [ERR_INVALID_HTTP_TOKEN]: Header name must be a valid HTTP token [":method"]

export function Forward(request: Request, endpoint: string): void {
    // Remove pseudoheaders because they break forwarding
    let fwdHeaders = { ...request.req.headers };
    delete fwdHeaders[':path'];
    delete fwdHeaders[':scheme'];
    delete fwdHeaders[':method'];
    delete fwdHeaders[':authority'];
    delete fwdHeaders['host'];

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

    // Make the forwarded request using HTTP/1
    const req = ((url.protocol === "http:" || url.protocol === "wss:")? https : http).request(options, (res) => {
        // Filter out HTTP/1.x-specific connection headers
        const filteredHeaders = Object.fromEntries(
            Object.entries(res.headers).filter(([key]) => 
                !['connection', 'keep-alive', 'transfer-encoding', 'upgrade'].includes(key.toLowerCase())
            )
        );
    
        // Now, set the filtered headers to the HTTP/2 response
        request.res.writeHead(res.statusCode || 200, filteredHeaders);
    
        // Pipe the response body to the HTTP/2 response
        res.pipe(request.res);
    });

    // Forward any request body
    //@ts-ignore
    if (request.req.body) {
        //@ts-ignore
        req.write(request.req.body);
    }

    req.end();
}