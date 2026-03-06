import { isAbsolute, join, relative, resolve, sep } from "path";
import { HalogenModule, HalogenModuleOpts, Next } from "../halogenModule";
import { Request, REQUEST_API_VERSION } from "../Request";

function RelativePathProtect(request: Request, next?: Next): void {
	request.timings.push(["RelativePathProtection", new Date()]);
	//site must be registered in sever to access files.
	if (!request.site) {
		return request.terminate(404);
	} else {
		//generate path and check for existance
		const pathname = request.explicitHeaders.pathname || "/";
		let rootPath = join(request.server.root, "www", request.site.name, request.site.root);
		let bad;
		try {
			const rootWithSep = rootPath.endsWith(sep) ? rootPath : rootPath + sep;

			const resolved = resolve(rootPath, "." + (pathname || "/"));

			bad = !(resolved === rootPath || resolved.startsWith(rootWithSep));
		} catch (e) {
			bad = true;
		}

		if (bad) {
			return request.terminate(400);
		} else {
			next ? next(request) : 0;
		}
	}
}

export default {
	run: RelativePathProtect,
	isSource: false,
	isSync: false,
	name: "PathProtect",
	version: "1.0.0-0",
	request_api_version: REQUEST_API_VERSION
} as HalogenModuleOpts;
