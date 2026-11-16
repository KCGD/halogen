/**
 * This module is responsible for validating urls and denying ones that are malformed / malicious
 */

import validator from "validator";
import { Request, REQUEST_API_VERSION } from "../Request";
import { HalogenModule, HalogenModuleOpts, Next } from "../halogenModule";

//consts
const MAX_URL_SIZE: number = 2048;

function ValidateUrl(request: Request, next?: Next): void {
	request.timings.push(["ValidateUrl", new Date()]);
	if (!(request.explicitHeaders.url || request.explicitHeaders.host)) {
		return request.terminate(400);
	} else {
		let url = `${request.explicitHeaders.scheme}://${request.explicitHeaders.host}${encodeURI(request.explicitHeaders.url)}`;
		let valid: boolean = validator.isURL(url, {
			protocols: ["http", "https", "ws", "wss", "ftp"],
			require_protocol: true,
			require_valid_protocol: true,
			require_host: true,
			allow_query_components: true,
			require_tld: false
		});

		// if invalid, terminate
		if (!valid || url.length > MAX_URL_SIZE) {
			return request.terminate(400, undefined, { rescode: "Invalid URL" });
		}

		next ? next(request) : 0;
	}
}

export default {
	run: ValidateUrl,
	isSource: false,
	isSync: false,
	name: "ValidateUrl",
	version: "1.0.0-0",
	request_api_version: REQUEST_API_VERSION
} as HalogenModuleOpts;
