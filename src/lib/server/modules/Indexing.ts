/**
 * Module handles directory indexing
 */

import { isAbsolute, join, normalize, parse, sep } from "path";
import { Request, REQUEST_API_VERSION } from "../Request";
import { HalogenModule, HalogenModuleOpts, Next } from "../halogenModule";
import { readdirSync, statSync } from "fs";
import { BuildIndexPage } from "../../builders/index/indexBuilder";
import { DANGEROUS_EXTENSIONS } from "../core";

function Indexing(request: Request, next?: Next): void {
	request.timings.push(["Indexing", new Date()]);
	//forward if no site specified (cannot determine indexing rules)
	if (!request.site || !request.site.AllowIndexing) {
		next ? next(request) : null;
	} else {
		let root: string = join(request.server.root, "www", request.site.name, request.site.root);
		let isdir = statSync(join(root, request.explicitHeaders.pathname)).isDirectory();
		/**
		 * Check if target is a directory. If not, forward
		 */
		if (!isdir) {
			next ? next(request) : null;
		} else {
			/**
			 * Compare request path against allowed indexes
			 */
			let path: string;
			//split based on if site specifies absolute root or not. if not absolute, join with: server root, www, site name, [site relative root]

			if (isAbsolute(request.site.root)) {
				//is absolute, join request url to site root
				path = join(request.site.root, request.explicitHeaders.pathname);
			} else {
				//is relative
				//join request url with generated root
				path = join(
					request.server.root,
					"www",
					request.site.name,
					request.site.root,
					request.explicitHeaders.pathname
				);
			}

			let doing_index = false;
			let norm = normalize(path);
			if (norm.endsWith(sep)) {
				norm = norm.slice(0, -1);
			}

			if (request.site.AllowIndexing) {
				for (const shared of request.site.AllowIndexing) {
					// wildcard path, check by start
					if (shared.endsWith("*")) {
						let shared_n = join(
							request.server.root,
							"www",
							request.site.name,
							request.site.root,
							normalize(shared.slice(0, -1))
						);

						if (shared_n.endsWith(sep)) {
							shared_n = shared_n.slice(0, -1);
						}

						if (norm.startsWith(shared_n)) {
							doing_index = true;
						}
					}

					// single path, check by end
					else if (
						norm ===
						join(
							request.server.root,
							"www",
							request.site.name,
							request.site.root,
							normalize(shared)
						)
					) {
						doing_index = true;
					}
				}
			}

			/**
			 * Proceed based on indexingAllowed boolean
			 */
			if (doing_index) {
				let files = readdirSync(join(root, request.explicitHeaders.pathname));
				let site = request.site;

				if (
					!(
						request.site.allow_dangerous_extensions &&
						request.site.allow_dangerous_extensions === "true"
					)
				) {
					// if extension is dangerous
					files = files.filter((file) => {
						let ext = parse(file).ext;
						if (DANGEROUS_EXTENSIONS.includes(ext)) {
							// if extension not in override list
							if (
								!(
									site.dangerous_extension_override &&
									site.dangerous_extension_override.includes(ext)
								)
							) {
								return false;
							}
						}

						return true;
					});
				}

				request.res.writeHead(200);
				BuildIndexPage(request.explicitHeaders.pathname, files, request);

				//reveiw this one
				request.logger({
					host: request.explicitHeaders.host,
					ip: request.explicitHeaders.ip,
					request: request.explicitHeaders.url,
					resbytes: request.res.writableLength.toString(),
					rescode: "200",
					useragent: request.explicitHeaders.useragent
				});

				return;
			} else if (isdir) {
				// accessing directory without indexing allowed
				console.log("directory read without index");
				return request.terminate(404);
			} else {
				// normal directory
				next ? next(request) : 0;
			}
		}
	}
}

export default {
	run: Indexing,
	isSource: false,
	isSync: false,
	name: "Index",
	version: "1.0.0-0",
	request_api_version: REQUEST_API_VERSION
} as HalogenModuleOpts;
