import { HalogenModule, HalogenModuleOpts, Next } from "../halogenModule";
import { Request, REQUEST_API_VERSION } from "../Request";

/**
 * Module responsible for applying per-site additional headers
 * Specified in site.conf headers property
 */
function Headers(request: Request, next?: Next): any {
	if (!request.site) {
		return request.terminate(403);
	}

	// skip if no headers specified
	if (!request.site.headers) {
		return next ? next(request) : 0;
	}

	// apply each header
	for (const header of Object.keys(request.site.headers)) {
		request.res.setHeader(header, request.site.headers[header]);
	}

	// forward request
	next ? next(request) : 0;
}

export default {
	run: Headers,
	isSource: false,
	isSync: false,
	name: "HttpHeaders",
	version: "1.0.0-0",
	request_api_version: REQUEST_API_VERSION
} as HalogenModuleOpts;
