import { Request, REQUEST_API_VERSION } from "../Request";
import { HalogenModule, Next } from "../halogenModule";

function LOGTEST(request: Request, next?: Next): void {
	next ? next(request) : null;
	request.logger({
		host: request.explicitHeaders.host,
		ip: request.req.socket.remoteAddress,
		rescode: "302",
		request: request.explicitHeaders.url,
		resbytes: "0",
		useragent: request.req.headers["user-agent"]
	});
}

export default new HalogenModule(LOGTEST, {
	isSource: false,
	isSync: false,
	name: "Test Logger",
	version: "1.0.0-0",
	request_api_version: REQUEST_API_VERSION
});
