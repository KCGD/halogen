/**
 * Module handles mime-type (content-type header)
 */

import { parse } from "path";
import { Request, REQUEST_API_VERSION } from "../Request";
import { HalogenModule, HalogenModuleOpts, Next } from "../halogenModule";

import * as mime from "mime-types";

function MimeType(request: Request, next?: Next): void {
	request.timings.push(["MimeType", new Date()]);
	/**
	 * get mime type
	 */
	let mimeheader = mime.contentType(parse(request.explicitHeaders.pathname).ext);

	/**
	 * Check if header found, otherwise leave blank
	 */
	if (!mimeheader) {
		next ? next(request) : null;
	} else if (!request.res.getHeaderNames().includes("content-type")) {
		request.res.appendHeader("content-type", mimeheader);
		next ? next(request) : null;
	} else {
		next ? next(request) : null;
	}
}

export default {
	run: MimeType,
	isSource: false,
	isSync: false,
	name: "MimeType",
	version: "1.0.0-0",
	request_api_version: REQUEST_API_VERSION
} as HalogenModuleOpts;
