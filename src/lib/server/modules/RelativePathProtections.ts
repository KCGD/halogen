import { isAbsolute, join, relative, resolve } from "path";
import { HalogenModule, Next } from "../halogenModule";
import { Request } from "../Request";
import { TEMP_Serve401, TEMP_Serve404 } from "../core";

function RelativePathProtect(request: Request, next?: Next): void {
	request.timings.push(["RelativePathProtection", new Date()]);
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
		let root = join(request.server.root, "www", request.site.name, "root");
		let bad;
		try {
			bad = relative(resolve(join(root, decodeURI(request.explicitHeaders.url))), root).startsWith('..');
			//bad = false;
		} catch (e) {
			bad = true;
		}

		if(bad) {
			request.res.writeHead(403);
			request.res.end("Bad request");
			return;
		} else {
			next ? next(request) : 0;
		}
	}
}

export default new HalogenModule(RelativePathProtect, {
	isSource: false,
	isSync: false,
	name: "Path protection"
});
