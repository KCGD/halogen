import { Request, REQUEST_API_VERSION } from "../Request";
import { HalogenModule, Next } from "../halogenModule";

function SNI(request: Request, next?: Next): void {}

export default new HalogenModule(SNI, {
	isSource: false,
	isSync: false,
	name: "SNI",
	version: "1.0.0-0",
	request_api_version: REQUEST_API_VERSION
});
