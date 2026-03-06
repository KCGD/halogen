import { existsSync } from "fs";
import { Request, REQUEST_API_VERSION } from "../Request";
import { HalogenModule, HalogenModuleOpts, Next } from "../halogenModule";
import { join } from "path";

function DefaultPagePriority(request: Request, next?: Next): void {
	request.timings.push(["DefaultPagePriority", new Date()]);
	if (!request.site?.defaultPagePriority) {
		next ? next(request) : null;
	} else {
		/**
		 * Iterate all default pages, if found break and forward
		 */
		for (let i = 0; i < request.site.defaultPagePriority.length; i++) {
			let thisPage: string = request.site.defaultPagePriority[i];

			if (
				existsSync(
					join(
						request.server.root,
						"www",
						request.site.name,
						request.site.root,
						request.explicitHeaders.pathname,
						thisPage
					)
				)
			) {
				/**
				 * default page exists, append to url and break loop
				 */
				request.explicitHeaders.pathname = join(request.explicitHeaders.pathname, thisPage);
				break;
			}
		}

		/**
		 * Loop done, forward from here
		 */
		next ? next(request) : null;
	}
}

export default {
	run: DefaultPagePriority,
	isSource: false,
	isSync: false,
	name: "DefaultPage",
	version: "1.0.0-0",
	request_api_version: REQUEST_API_VERSION
} as HalogenModuleOpts;
