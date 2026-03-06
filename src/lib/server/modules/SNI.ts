import { Request, REQUEST_API_VERSION } from "../Request";
import { HalogenModule, HalogenModuleOpts, Next } from "../halogenModule";

function SNI(request: Request, next?: Next): void {}

export default {
	run: SNI,
	isSource: false,
	isSync: false,
	name: "SNI",
	version: "1.0.0-0",
	request_api_version: REQUEST_API_VERSION
} as HalogenModuleOpts;
