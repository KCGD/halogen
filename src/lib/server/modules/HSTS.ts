/**
 * This module is responsible for handling HSTS headers (specified in server conf)
 */
import { Request, REQUEST_API_VERSION } from "../Request";
import { HalogenModule, HalogenModuleOpts, Next } from "../halogenModule";

function HSTS(request: Request, next?: Next): void {
	request.timings.push(["HSTS", new Date()]);
	if (!request.server.security?.["Strict-Transport-Security"]) {
		/**
		 * dont modify request
		 */
		next ? next(request) : null;
	} else {
		/**
		 * Apply HSTS header and forward
		 */
		request.res.setHeader(
			"Strict-Transport-Security",
			request.server.security["Strict-Transport-Security"]
		);
		next ? next(request) : null;
	}
}

export default {
	run: HSTS,
	isSource: false,
	isSync: false,
	name: "HSTS",
	version: "1.0.0-0",
	request_api_version: REQUEST_API_VERSION	
} as HalogenModuleOpts;