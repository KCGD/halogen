/**
 * This module is responsible for converting urls out of encoded url form to a normal file path
 */
import { Request, REQUEST_API_VERSION } from "../Request";
import { HalogenModule, HalogenModuleOpts, Next } from "../halogenModule";

function BrotliBlock(request: Request, next?: Next): void {
    request.timings.push(["BrotliBlock", new Date()]);

    const encoding = request.req.headers["content-encoding"];

    if (typeof encoding === "string" && encoding.toLocaleLowerCase().includes('br')) {
        request.res.writeHead(415, {
            "Content-Type": "text/plain; charset=utf-8"
        });
        request.res.end(
            "Compressed request bodies temporarily disabled."
        );
        return;
    }

    next?.(request);
}

export default {
	run: BrotliBlock,
	isSource: false,
	isSync: false,
	name: "BrotliBlock",
	version: "1.0.0",
	request_api_version: REQUEST_API_VERSION
} as HalogenModuleOpts;
