import { isAbsolute, join, relative, resolve } from "path";
import { HalogenModule, Next } from "../halogenModule";
import { Request } from "../Request";
import { terminate } from "../core";

function RelativePathProtect(request: Request, next?: Next): void {
	request.timings.push(["RelativePathProtection", new Date()]);
	//site must be registered in sever to access files.
	if (!request.site) {
		return terminate(request, 404);
	} else {
		//generate path and check for existance
		let root = join(request.server.root, "www", request.site.name, "root");
		let bad;
		try {
			bad = !resolve(join(root, decodeURI(request.explicitHeaders.url))).startsWith(root);
		} catch (e) {
			bad = true;
		}

		if(bad) {
			return terminate(request, 400);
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
