/**
 * Basic module structure
 */
import { HalogenModuleOpts, Request, REQUEST_API_VERSION } from "./generated/declarations";
import { Next } from "./generated/declarations";

function MyModule(request: Request, next?: Next): void {
    console.log(`Hello from my module!`);
    next ? next(request) : null;
}

export default {
	run: MyModule,
	name: "MyModule",
	isSource: false,
	isSync: false,
	version: "1.0.0",
	request_api_version: 1,
} as HalogenModuleOpts;