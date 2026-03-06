import { existsSync, lstatSync } from "fs";
import { Request, REQUEST_API_VERSION } from "../Request";
import { HalogenModule, HalogenModuleOpts, Next } from "../halogenModule";
import { isAbsolute, join, normalize, parse, relative } from "path";
import { Contains, GetPerms } from "../../fsUtil/access";
import { CODES, DANGEROUS_EXTENSIONS } from "../core";

function FileAccess(request: Request, next?: Next): void {
	request.timings.push(["FileAccess", new Date()]);

	//site must be registered in sever to access files.
	if (!request.site) {
		return request.terminate(400);
	} else {
		//generate path and check for existance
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

		//check if path exists
		if (!existsSync(path)) {
			return request.terminate(404);
		}

		//check if accessable
		else if (!Contains(GetPerms(path), ["r"])) {
			//halogen not allowed to read resource
			return request.terminate(403);
		}

		// check if file contains dangerous extension
		let ext = parse(path).ext;
		// if allowing dangerous extensions NOT enabled
		if (
			!(
				request.site.allow_dangerous_extensions &&
				request.site.allow_dangerous_extensions === "true"
			)
		) {
			// if extension is dangerous
			if (DANGEROUS_EXTENSIONS.includes(ext)) {
				// if extension not in override list
				if (
					!(
						request.site.dangerous_extension_override &&
						request.site.dangerous_extension_override.includes(ext)
					)
				) {
					// 404 - pretend it does not exist
					return request.terminate(404);
				}
			}
		}

		// get stats
		const STAT = lstatSync(path);

		// check if accessing a symlink
		if (STAT.isSymbolicLink() && !request.site.follow_symlinks) {
			// do not follow symbolic links if not allowed
			return request.terminate(403, undefined, { rescode: CODES.NO_FOLLOW_SYMLINKS });
		}

		// check if reading a directory
		// if path not in indexed directories, 403
		if (STAT.isDirectory()) {
			let doing_index = false;
			let norm = normalize(path);

			if (norm.endsWith("/")) {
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

						if (shared_n.endsWith("/")) {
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

			// trying to access non-indexed directory, 403
			if (!doing_index) {
				return request.terminate(403);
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

export default {
	run: FileAccess,
	isSource: false,
	isSync: false,
	name: "FileAccess",
	version: "1.0.0-0",
	request_api_version: REQUEST_API_VERSION	
} as HalogenModuleOpts;
