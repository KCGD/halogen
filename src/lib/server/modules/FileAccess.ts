import { existsSync, statSync } from "fs";
import { Request } from "../Request";
import { HalogenModule, Next } from "../halogenModule";
import { isAbsolute, join, normalize, relative } from "path";
import { TEMP_Serve401, TEMP_Serve403, TEMP_Serve404 } from "../core";
import { Contains, GetPerms } from "../../fsUtil/access";

/**
 * WORKFLOW:
 *  file exists? [404 / continue]
 *  halogen can access file? [401 / continue]
 *  file is in site's scope? [404 / continue] [IRRELEVANT, SITE FACTORS INTO PATH]
 *  other (like cookie / session)
 *  continue
 *
 *  for pages: have halogen have a set of default pages (it works / 404 / 401, etc)
 *  sites can provide overrides for these pages to server their own, otherwise defaults to halogen's pages
 */
function FileAccess(request: Request, next?: Next): void {
	request.timings.push(["FileAccess", new Date()]);
	//site must be registered in sever to access files.
	if (!request.site) {
		TEMP_Serve404(request);
		request.logger({
			host: request.explicitHeaders.host,
			ip: request.explicitHeaders.ip,
			request: decodeURI(request.explicitHeaders.url),
			resbytes: "0",
			rescode: "404",
			useragent: request.explicitHeaders.useragent
		});
	} else {
		//generate path and check for existance
		let path: string;
		//split based on if site specifies absolute root or not. if not absolute, join with: server root, www, site name, [site relative root]

		if (isAbsolute(request.site.root)) {
			//is absolute, join request url to site root
			path = join(request.site.root, decodeURI(request.explicitHeaders.pathname));
		} else {
			//is relative
			//join request url with generated root
			path = join(
				request.server.root,
				"www",
				request.site.name,
				request.site.root,
				decodeURI(request.explicitHeaders.pathname)
			);
		}

		//check if path exists
		if (!existsSync(path)) {
			//console.log(path);
			//path doesnt exist
			TEMP_Serve404(request);
			request.logger({
				host: request.explicitHeaders.host,
				ip: request.explicitHeaders.ip,
				request: decodeURI(request.explicitHeaders.url),
				resbytes: "0",
				rescode: "404",
				useragent: request.explicitHeaders.useragent
			});
		}

		//check if accessable
		else if (!Contains(GetPerms(path), ["r"])) {
			//halogen not allowed to read resource
			TEMP_Serve401(request);
			request.logger({
				host: request.explicitHeaders.host,
				ip: request.explicitHeaders.ip,
				request: decodeURI(request.explicitHeaders.url),
				resbytes: "0",
				rescode: "401",
				useragent: request.explicitHeaders.useragent
			});
		}

		// check if reading a directory
		// if path not in indexed directories, 403
		else if (statSync(path).isDirectory()) {
			let doing_index = false;
			let norm = normalize(path);

			if(norm.endsWith('/')) {
				norm = norm.slice(0, -1);
			}

			if (request.site.AllowIndexing) {
				for (const shared of request.site.AllowIndexing) {
					// wildcard path, check by start
					if(shared.endsWith('*')) {
						let shared_n = normalize(shared.slice(0, -1));

						if(shared_n.endsWith('/')) {
							shared_n = shared_n.slice(0, -1);
						}
						
						console.log(norm, shared_n, norm.endsWith(shared_n));

						if (norm.endsWith(shared_n)) {
							doing_index = true;
						}
					}
					
					// single path, check by end
					else if (norm.endsWith(normalize(shared))) {
						doing_index = true;
					}
				}
			}

			// trying to access non-indexed directory, 403
			if (!doing_index) {
				TEMP_Serve403(request);
				request.logger({
					host: request.explicitHeaders.host,
					ip: request.explicitHeaders.ip,
					request: decodeURI(request.explicitHeaders.url),
					resbytes: "0",
					rescode: "403",
					useragent: request.explicitHeaders.useragent
				});
				return;
			}

			// forward request to be indexed
			next ? next(request) : null;
		}

		//path is good
		else {
			next ? next(request) : null;
		}
	}
}

export default new HalogenModule(FileAccess, {
	isSource: false,
	isSync: false,
	name: "File Access"
});
