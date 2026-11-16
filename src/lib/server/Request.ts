import { IncomingMessage, OutgoingHttpHeaders, ServerResponse } from "http";
import { Http2ServerRequest, Http2ServerResponse } from "http2";
import { Server } from "../config2/halogenConfig";
import { SiteConfig } from "../config2/siteConfig";
import { logFormatInfo } from "../util/logFormatter";
import { PAGES } from "../builders/pages/error";

export const REQUEST_API_VERSION: number = 1;

type Range = {
	start: number;
	end: number;
};

type Timestamp = [string, Date];

interface LogFunction {
	(info: logFormatInfo): void;
}

export type ExplicitHeaders = {
	url: string;
	pathname: string;
	host: string | undefined;
	scheme: string;
	ip: string | undefined;
	useragent: string | undefined;
};

/**
 * Terminate request with code and message
 * @param res
 * @param code
 * @param message
 * @returns
 */
interface TerminateOptionalPrarams {
	content?: any;
	forward?: any;
	rescode?: string;
	bytes?: number;
}
interface TerminateFunction {
	(code: number, headers?: OutgoingHttpHeaders, opts?: TerminateOptionalPrarams): void;
}
export function terminate(
	request: Request,
	code: number,
	headers?: OutgoingHttpHeaders,
	opts?: TerminateOptionalPrarams
): void {
	request.res.writeHead(code, headers);

	if (opts?.content) {
		request.res.end(opts.content);
	} else {
		switch (code) {
			case 400:
				{
					request.res.end(
						PAGES.ERROR("400", "Bad Request", "Request was malformed or unacceptable.")
					);
				}
				break;

			case 401:
				{
					request.res.end(PAGES.ERROR("401", "Unauthorized", "Request not authorized."));
				}
				break;

			case 403:
				{
					request.res.end(
						PAGES.ERROR(
							"403",
							"Not Allowed",
							"Server was not allowed to access the requested resource."
						)
					);
				}
				break;

			case 404:
				{
					request.res.end(
						PAGES.ERROR("404", "Not Found", "The requested resource was not found.")
					);
				}
				break;

			case 429:
				{
					request.res.end(
						PAGES.ERROR(
							"429",
							"Too many requests",
							"Too many requests have been made to this resource."
						)
					);
				}
				break;

			default: {
				request.res.end(opts?.content);
			}
		}
	}

	request.logger({
		host: request.explicitHeaders.host,
		ip: request.explicitHeaders.ip,
		request: request.explicitHeaders.url,
		resbytes: opts?.bytes?.toString(),
		forward: opts?.forward,
		rescode: String(code),
		useragent: request.explicitHeaders.useragent
	});
}

export class Request {
	req: Http2ServerRequest | IncomingMessage;
	res: Http2ServerResponse | ServerResponse<IncomingMessage>;
	server: Server;
	range: Range;
	site: SiteConfig | undefined;
	statusCode: number;
	logger: LogFunction;
	terminate: TerminateFunction;
	explicitHeaders: ExplicitHeaders;
	timings: Array<Timestamp> = new Array<Timestamp>();

	constructor(
		explicitHeaders: ExplicitHeaders,
		request: Http2ServerRequest | IncomingMessage,
		response: Http2ServerResponse | ServerResponse<IncomingMessage>,
		srv: Server,
		logger: LogFunction
	) {
		this.explicitHeaders = explicitHeaders;
		this.req = request;
		this.res = response;
		this.server = srv;
		this.statusCode = 0;
		this.logger = logger;
		this.terminate = (code, headers, opts) => {
			terminate(this, code, headers, opts);
		};
		this.range = {
			start: 0,
			end: 0
		};

		// initial timestamp
		this.timings.push(["Initialization", new Date()]);
	}

	//setter for site config. Does not include in constructor. Sitemap is made in core
	public setSite(config: SiteConfig): void {
		this.site = config;
	}
}
