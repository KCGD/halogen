import { escape } from "validator";
import { Request, REQUEST_API_VERSION } from "../Request";
import { HalogenModule, HalogenModuleOpts, Next } from "../halogenModule";

function Sanitize(request: Request, next?: Next): void {
	request.timings.push(["Sanitize", new Date()]);
	let url = new URL(
		`${request.explicitHeaders.scheme}://${request.explicitHeaders.host}${encodeURI(request.explicitHeaders.url)}`
	);

	//perform sanitization
	for (const [key, value] of url.searchParams) {
		url.searchParams.set(key, escape(value));
	}

	//re-assign sanitized url
	request.explicitHeaders.url = `${url.pathname}${url.search}`;

	//forward request
	next ? next(request) : null;
}

export default {
	run: Sanitize,
	isSource: false,
	isSync: false,
	name: "SanitizeUrl",
	version: "1.0.0-0",
	request_api_version: REQUEST_API_VERSION
} as HalogenModuleOpts;
