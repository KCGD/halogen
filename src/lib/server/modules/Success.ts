import { Request, REQUEST_API_VERSION } from "../Request";
import { HalogenModule, Next } from "../halogenModule";

function success(request: Request, next?: Next): void {
	request.timings.push(["Sucess", new Date()]);
	try {
		request.res.end();
	} catch (e) {
		// already ended
	}
	/**
	 * REQUEST FINISH
	 */
}

export default new HalogenModule(success, {
	isSource: false,
	isSync: false,
	name: "Success",
	version: "1.0.0-0",
	request_api_version: REQUEST_API_VERSION
});
