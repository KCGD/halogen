/**
 * This module is responsible for converting urls out of encoded url form to a normal file path
 */
import { Request, REQUEST_API_VERSION } from "../Request";
import { HalogenModule, Next } from "../halogenModule";

function URLConv(request: Request, next?: Next): void {
	request.timings.push(["URLConv", new Date()]);
	if (request.explicitHeaders.url) {
		request.explicitHeaders.url = decodeURI(request.explicitHeaders.url);
	}

	next ? next(request) : null;
}

export default new HalogenModule(URLConv, {
	isSource: false,
	isSync: false,
	name: "Convert URL",
	version: "1.0.0-0",
	request_api_version: REQUEST_API_VERSION
});
