/**
 * This module is responsible for handling base redirects (eg: http --> https)
 */

import { Request, REQUEST_API_VERSION } from "../Request";

import { HalogenModule, HalogenModuleOpts, Next } from "../halogenModule";

function HttpUpgrade(request: Request, next?: Next): void {
	request.timings.push(["Http2Https", new Date()]);

	let host: string | undefined = request.explicitHeaders.host;

	// fail if no hostname provided
	if (!host) {
		return request.terminate(400);
	}

	// see if host is excluded
	let host_excluded = request.server.redirect?.exclude_hostnames?.includes(host);

	if (request.server.redirect && !host_excluded) {
		/******************
                ISSUE
        ******************/
		//On redirect, 'accept-encoding' is always set to 'text/html'. This probably gets redefined later in the pipeline but it should be done explicitly
		//request is never explicitly ended?
		//make own module ?

		let newurl = request.server.redirect.uri
			.replace("$host", host)
			.replace("$path", request.explicitHeaders.url);

		// redirect user
		try {
			request.res.writeHead(302, {
				Location: newurl,
				"Content-Type": "text/html; charset=utf-8"
			});
			request.res.end();
		} catch (e) {
			return request.terminate(400);
		}

		//log redirection
		request.logger({
			forward: newurl,
			host: host,
			ip: request.explicitHeaders.ip,
			request: request.explicitHeaders.url,
			resbytes: "0",
			rescode: "302",
			useragent: request.explicitHeaders.useragent
		});
	} else {
		next ? next(request) : null;
	}
}

export default {
	run: HttpUpgrade,
	isSource: false,
	isSync: false,
	name: "HttpUpgrade",
	version: "1.0.0-0",
	request_api_version: REQUEST_API_VERSION
} as HalogenModuleOpts;
