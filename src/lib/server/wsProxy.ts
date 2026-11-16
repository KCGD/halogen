import { Server as HttpServer, IncomingMessage } from "http";
import { Http2SecureServer } from "http2";
import HttpProxy from "http-proxy";
import { Socket } from "net";
import { Server } from "../config2/halogenConfig";
import { SiteConfig } from "../config2/siteConfig";
import { hostnameMap } from "./core";
import { Log } from "../util/debug";

const wsProxy = HttpProxy.createProxyServer({
	ws: true,
	changeOrigin: true,
	xfwd: true
});

wsProxy.on("error", (err, req, socket) => {
	Log("E", true, `WS Proxy error: ${err instanceof Error ? err.message : String(err)}`);

	if (socket && "end" in socket) {
		try {
			socket.end();
		} catch {}
	}
});

wsProxy.on("proxyReqWs", (proxyReq, req, socket, options) => {
	Log(
		"I",
		true,
		`WS:: PROXY ${req.headers.host}${req.url ?? ""} -> ${String(options.target)}${req.url ?? ""}`
	);
});

export function WsProxy(HttpServer: Http2SecureServer | HttpServer, Server: Server): void {
	HttpServer.on("upgrade", (req: IncomingMessage, socket: Socket, head: Buffer): void => {
		try {
			const host = req.headers.host;
			if (!host || !hostnameMap[host]) {
				socket.end();
				return;
			}

			const site: SiteConfig = hostnameMap[host];
			if (!site.forwards_ws) {
				socket.end();
				return;
			}

			const incoming = new URL(req.url ?? "/", "http://placeholder");
			const fwds = Object.keys(site.forwards_ws);

			let matchKey: string | null = null;
			for (const key of fwds) {
				if (
					key === "*" ||
					incoming.pathname === key ||
					incoming.pathname.startsWith(key.endsWith("/") ? key : key + "/")
				) {
					if (!matchKey || key.length > matchKey.length) {
						matchKey = key;
					}
				}
			}

			if (!matchKey) {
				socket.end();
				return;
			}

			const target = new URL(site.forwards_ws[matchKey]);

			let rewrittenPath = incoming.pathname;
			if (matchKey !== "*") {
				if (incoming.pathname === matchKey) {
					rewrittenPath = "/";
				} else if (incoming.pathname.startsWith(matchKey + "/")) {
					rewrittenPath = incoming.pathname.slice(matchKey.length) || "/";
				}
			}

			target.pathname = rewrittenPath;
			target.search = incoming.search;

			// Important: http-proxy uses req.url for the upstream path
			req.url = target.pathname + target.search;

			Log("I", true, `WS:: CONNECT [${target.toString()}]`);

			const headers: Record<string, string> = {};

			if (typeof req.headers.cookie === "string") headers.cookie = req.headers.cookie;
			if (typeof req.headers.authorization === "string")
				headers.authorization = req.headers.authorization;
			if (typeof req.headers.origin === "string") headers.origin = req.headers.origin;
			if (typeof req.headers["sec-websocket-protocol"] === "string") {
				headers["sec-websocket-protocol"] = req.headers["sec-websocket-protocol"];
			}

			wsProxy.ws(req, socket, head, {
				target: target.origin,
				changeOrigin: true,
				xfwd: true,
				secure: target.protocol === "wss:",
				headers
			});
		} catch (e) {
			Log("E", false, `WS Proxy error: ${e instanceof Error ? e.message : String(e)}`);
			socket.end();
		}
	});
}
