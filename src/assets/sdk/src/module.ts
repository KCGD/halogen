/**
 * Basic module structure
 */
import { HalogenModuleOpts, Next, Request, Server } from "./generated/declarations";

function init(server: Server): any {
	console.log("Module initialized!");
}

function MyModule(request: Request, next?: Next): void {
	console.log(`Module recieved request!`);
	next ? next(request) : null;
}

export default {
	run: MyModule,
	init: init,
	name: "MyModule",
	isSource: false,
	isSync: false,
	version: "1.0.0",
	request_api_version: 1
} as HalogenModuleOpts;
