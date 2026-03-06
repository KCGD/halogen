/**
 * Basic module structure
 */
import { Request, REQUEST_API_VERSION } from "./generated/declarations";
import { HalogenModule, Next } from "./generated/declarations";

function MyModule(request: Request, next?: Next): void {
    console.log(`Hello from my module!`);
    next ? next(request) : null;
}

export default new HalogenModule(MyModule, {
	isSource: false,
	isSync: false,
	name: "MyModule",
	version: "1.0.0-0",
	request_api_version: REQUEST_API_VERSION
});
