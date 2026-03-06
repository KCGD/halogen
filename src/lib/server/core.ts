/**
 * server http core module
 * This module:
 *  Handles the creation of the http server
 *  Applies SSL / TLS rules from configuration
 *  Applies other base http options (anything in node's http opts)
 *  Handles config-level redirects (eg: http ==> https, NOT internal forwarding)
 *
 * Next module in pipeline should be the rate limiter
 */

import * as constants from "constants";
import { existsSync, readFileSync, readdirSync } from "fs";
import {
	Http2SecureServer,
	Http2ServerRequest,
	Http2ServerResponse,
	SecureServerOptions,
	createSecureServer
} from "http2";
import { Config } from "../../main";
import { Server } from "../config2/halogenConfig";
import IPC from "../ipc/forkedIpc";
import { Log } from "../util/debug";
import { AccessLog, ServerLog } from "../workers/workerlogopts";
import { ExplicitHeaders, Request, REQUEST_API_VERSION } from "./Request";

//halogen modules
import { join, normalize } from "path";
import { parseSync } from "../config2/parseSync";
import { SiteConfig, ValidateSiteConfig } from "../config2/siteConfig";
import HttpUpgrade from "./modules/HttpUpgrade";

import {
	Server as HttpServer,
	IncomingMessage,
	OutgoingHttpHeaders,
	ServerResponse,
	createServer
} from "http";
import { SecureContext, SecureContextOptions, createSecureContext } from "tls";
import { PAGES } from "../builders/pages/error";
import { isRelative } from "../util/common";
import { LogFormat } from "../util/logFormatter";
import { WORKER_SIGNALS } from "../workers/workers";
import { HalogenModule, HalogenModuleInfoSchema, HalogenModuleOpts, HalogenModuleSchema } from "./halogenModule";
import { WsProxy } from "./wsProxy";
import { NATIVE_MODULES } from "./modules/modules";

//CONSTANTS
export const RESPONSE_DATA_STREAM_NAME: string = "res";

// RES CODES
export const CODES = {
	NOIP: "NO_IP",
	FWDFAIL: "FORWARD_FAILED",
	NO_FOLLOW_SYMLINKS: "NO_FOLLOW_SYMLINKS"
};

// dangerous extensions
export const DANGEROUS_EXTENSIONS = [
	// keys / certs
	".key",
	".pem",
	".crt",
	".cer",
	".pfx",
	".p12",
	".der",

	// config
	".conf",
	".cnf",
	".ini",
	".env",
	".yaml",
	".yml",
	".toml",
	".json",

	// logs / backups
	".log",
	".bak",
	".old",
	".swp",

	// misc secrets
	".htpasswd",
	".htaccess"
];

//hostname --> server mapping
//sites is an index of all site configs in the current webroot (SERVER.root/www)
//sites can have multiple hostnames, map hostname --> site name and index sites objects by name. so hostname --> name --> site
//this lets you pull relevant info like redirects from the correct site config based on the hostname
//could also cut the middleman by doing hostname --> site, but check for redefinitions of hostname --> site links
//this is ok because each worker will only operate on one server
//needs to be calculated per-worker
export let hostnameMap: { [key: string]: SiteConfig } = {};
export let secureContextMap: { [key: string]: SecureContext } = {};

/**
 * Define IPC
 */
let ipc: IPC;

/**
 * Initializes the halogen server
 * @param config - the server configuration object
 * @param targetServer - the server to start (must exist as server object in config)
 */
export async function CreateHalogenServer(targetServer: string): Promise<void> {
	// create IPC wrapper instance between worker and parent
	ipc = new IPC();
	ipc.check();

	// define server from targetserver
	let Server: Server = Config.servers[targetServer];
	if (!Server) {
		Log(`E`, false, `Server ${targetServer} does not exist.`);
		ipc.write(WORKER_SIGNALS.FAIL);
		process.exit(1);
	}

	/**
	 * Define server protocol settings
	 */
	// no tls1_3 option - no constant found SSL_OP_NO_TLSv1_3
	let sec = {
		tlsv1: Server.security?.TLS?.["1.0"] === "false" ? constants.SSL_OP_NO_TLSv1 : 0,
		tlsv1_1: Server.security?.TLS?.["1.1"] === "false" ? constants.SSL_OP_NO_TLSv1_1 : 0,
		tlsv1_2: Server.security?.TLS?.["1.2"] === "false" ? constants.SSL_OP_NO_TLSv1_2 : 0,
		ssl2_0: Server.security?.SSL?.["2.0"] === "false" ? constants.SSL_OP_NO_SSLv2 : 0,
		ssl3_0: Server.security?.SSL?.["3.0"] === "false" ? constants.SSL_OP_NO_SSLv3 : 0
	};

	/**
	 * Define server TLS and HTTP options
	 */
	// default secure context for the server
	const DEFAULT_CTX_OPTIONS: SecureContextOptions = {
		key:
			Server.ssl && Server.ssl_config?.key ? readFileSync(Server.ssl_config?.key) : undefined,
		cert:
			Server.ssl && Server.ssl_config?.cert
				? readFileSync(Server.ssl_config?.cert)
				: undefined,
		ca: Server.ssl && Server.ssl_config?.ca ? readFileSync(Server.ssl_config?.ca) : undefined,
		secureOptions: sec.tlsv1 | sec.tlsv1_1 | sec.tlsv1_2 | sec.ssl2_0 | sec.ssl3_0,
		honorCipherOrder: Server.security?.useCipherList && Server.security.ciphers ? true : false,
		ciphers:
			Server.security?.useCipherList && Server.security.ciphers
				? Server.security.ciphers.join(":")
				: undefined
	};

	// create the default context
	const DEFAULT_CTX = createSecureContext(DEFAULT_CTX_OPTIONS);

	// http(s) server settings
	let serverSettings: SecureServerOptions = {
		// import options from default context
		key: DEFAULT_CTX_OPTIONS.key,
		cert: DEFAULT_CTX_OPTIONS.cert,
		ca: DEFAULT_CTX_OPTIONS.ca,
		secureOptions: DEFAULT_CTX_OPTIONS.secureOptions,
		honorCipherOrder: DEFAULT_CTX_OPTIONS.honorCipherOrder,
		ciphers: DEFAULT_CTX_OPTIONS.ciphers,

		allowHTTP1: Server.allowHttp1 === "true",
		keepAlive: true,
		settings: { initialWindowSize: 12 * 1024 * 1024 },
		handshakeTimeout: 60000,

		/**
		 * SNI callback (uses secureContextMap on hostname)
		 */
		SNICallback(servername, cb) {
			let norm = servername.toLocaleLowerCase().replace(/\.$/, "");
			let ctx = secureContextMap[norm] ?? DEFAULT_CTX;

			if (cb) {
				cb(null, ctx);
				return;
			} else {
				return ctx;
			}
		}
	};

	/**
	 * Generate hostname --> site config map if the server is not rootless
	 */
	if (Server.root !== "none") {
		// site stored in root/www
		let sites: string[] = readdirSync(join(Server.root, "www"));
		for (let i = 0; i < sites.length; i++) {
			//for each site, register hostname --> site config relation
			let thisConfig = {} as SiteConfig;
			let thisConfigPath = join(Server.root, "www", sites[i], "site.conf");
			try {
				thisConfig = ValidateSiteConfig(parseSync(thisConfigPath));
			} catch (e) {
				throw new Error(`Config validation error:\n${thisConfigPath}:\n\n${e}\n`);
			}

			//iterate hostnames if site enabled
			if (thisConfig.enabled === "true") {
				let hostnames = [...new Set(thisConfig.hostnames.map((h) => normalizeHost(h)))];

				for (let ii = 0; ii < hostnames.length; ii++) {
					if (!hostnameMap[hostnames[ii]]) {
						hostnameMap[hostnames[ii]] = thisConfig;
					} else {
						//warn of redefenition of hostname
						Log(
							`E`,
							false,
							`Hostname ${hostnames[ii]} is defined multiple times (between "${hostnameMap[hostnames[ii]].name}" and "${thisConfig.name}").`
						);
						ipc.write(WORKER_SIGNALS.FAIL);
						process.exit(1);
					}
				}

				/**
				 * SNI
				 * check if ssl_config enabled, if so, ensure that "cert" and "key" are present
				 */
				if (thisConfig.ssl_config) {
					let sec_keys = Object.keys(thisConfig.ssl_config);
					if (!sec_keys.includes("cert") || !sec_keys.includes("key")) {
						// error worker (incomplete cert description)
						Log(
							`E`,
							false,
							`Incomplete secure context definition on site ${thisConfig.name}. Missing required fields cert, key.`
						);
						ipc.write(WORKER_SIGNALS.FAIL);
						process.exit(1);
					}

					// make sure files exist
					const sitepath = join(Server.root, "www", thisConfig.name);
					for (const k of Object.keys(thisConfig.ssl_config)) {
						let key = k as keyof typeof thisConfig.ssl_config;
						let keypath = thisConfig.ssl_config[key] as string;
						let searchpath: string;

						if (keypath.startsWith("/")) {
							// absolute
							searchpath = keypath;
						} else {
							// relative, join with site path
							searchpath = join(sitepath, keypath);
						}

						if (!existsSync(searchpath)) {
							Log(
								`E`,
								false,
								`ssl_config in site ${thisConfig.name}: cannot find "${key}" at ${searchpath}`
							);
							ipc.write(WORKER_SIGNALS.FAIL);
							process.exit(1);
						}
					}

					// create the secure context -- store in secureContextMap (hostname --> context)
					let ctx;
					try {
						let ssl = thisConfig.ssl_config;
						let certpath =
							ssl.cert && isRelative(ssl.cert) ? join(sitepath, ssl.cert) : ssl.cert;
						let keypath =
							ssl.key && isRelative(ssl.key) ? join(sitepath, ssl.key) : ssl.key;
						let capath = ssl.ca && isRelative(ssl.ca) ? join(sitepath, ssl.ca) : ssl.ca;
						let ctx_options: SecureContextOptions = {
							cert: certpath ? readFileSync(certpath) : undefined,
							key: keypath ? readFileSync(keypath) : undefined,
							ca: capath ? readFileSync(capath) : undefined,
							secureOptions: DEFAULT_CTX_OPTIONS.secureOptions,
							honorCipherOrder: DEFAULT_CTX_OPTIONS.honorCipherOrder,
							ciphers: DEFAULT_CTX_OPTIONS.ciphers
						};

						ctx = createSecureContext(ctx_options);
					} catch (e) {
						Log(
							`E`,
							false,
							`Error creating secure context for ${thisConfig.name}: ${e}`
						);
						ipc.write(WORKER_SIGNALS.FAIL);
						process.exit(1);
					}

					// assign secure context to context map
					for (const name of hostnames) {
						secureContextMap[name] = ctx;
					}
				}
			}
		}
	}

	/**
	 * 
	 * Load modules
	 * 
	 */
	let MODULE_REG = {} as {[key:string]: HalogenModule};

	// module register function
	function _register_module(mod:HalogenModuleOpts) {
		// create halogen module
		let module;
		try {
			module = new HalogenModule(mod);
		} catch (e) {
			// module creation failed
			Log(`E`, false, `Failed to build module ${mod.name}: ${e}`);
			ipc.write(WORKER_SIGNALS.FAIL);
			process.exit(1);
		}

		// test module against schema
		let test_module = HalogenModuleSchema.safeParse(module);
		if(!test_module.success) {
			let errors = test_module.error.issues.map((issue) => {
				return `|\t${issue.message}. Reading property [${issue.path.join(".")}]`;
			});
			throw `Module loading error: ${errors.join("\n")}`;
		}

		let info = module.info();
		let info_test = HalogenModuleInfoSchema.safeParse(info);
		if(!info_test.success) {
			let errors = info_test.error.issues.map((issue) => {
				return `|\t${issue.message}. Reading property [${issue.path.join(".")}]`;
			});
			throw `Module info verification error: ${errors.join("\n")}`;
		}

		// check for module API version
		if(info.api_version !== REQUEST_API_VERSION) {
			Log(`E`, false, `Module load error: API version missmatch: ${info.name}:${info.version} expects API ${info.api_version}, vs hosts's API: ${REQUEST_API_VERSION}`);
			ipc.write(WORKER_SIGNALS.FAIL);
			process.exit(1);
		}

		// register module
		if(typeof MODULE_REG[info.name] !== "undefined") {
			throw `Module conflict: ${info.name} previously registered.`;
		}

		Log(`I`, true, `Pipeline:: register module: ${info.name}:${info.version}`);
		MODULE_REG[info.name] = module;
	}

	/**
	 * Register native modules
	 */
	for(const MOD of NATIVE_MODULES) {
		try {
			_register_module(MOD);
		} catch (e) {
			Log(`E`, false, `Failed to register native module: ${e}`);
			ipc.write(WORKER_SIGNALS.FAIL);
			process.exit(1);
		}
	}

	/**
	 * Register forgien modules
	 */
	if(Server.modules) {
		for(const MOD of Server.modules.map((p) => normalize(p))) {
			// make sure it exists
			if(!existsSync(MOD)) {
				Log(`E`, false, `Module not found: ${MOD}`);
				ipc.write(WORKER_SIGNALS.FAIL);
				process.exit(1);
			}
	
			let mod_op;
			try {
				mod_op = (await import(MOD)).default.default;

				if(typeof mod_op !== "object") {
					throw `Module has no default export.`;
				}
			} catch (e) {
				Log(`E`, false, `Module load error: Failed to import "${MOD}": ${e}`);
				ipc.write(WORKER_SIGNALS.FAIL);
				process.exit(1);
			}
	
			// create module
			let module;
			try {
				module = new HalogenModule(mod_op);
			} catch (e) {
				Log(`E`, false, `Failed to build module "${MOD}": ${e}`);
				ipc.write(WORKER_SIGNALS.FAIL);
				process.exit(1);
			}

			// test module against schema
			let test_module = HalogenModuleSchema.safeParse(module);
			if(!test_module.success) {
				let errors = test_module.error.issues.map((issue) => {
					return `|\t${issue.message}. Reading property [${issue.path.join(".")}]`;
				});
				throw `Module loading error: ${errors.join("\n")}`;
			}

			let info = module.info();
			let info_test = HalogenModuleInfoSchema.safeParse(info);
			if(!info_test.success) {
				let errors = info_test.error.issues.map((issue) => {
					return `|\t${issue.message}. Reading property [${issue.path.join(".")}]`;
				});
				throw `Module info verification error: ${errors.join("\n")}`;
			}

			// check for module API version
			if(info.api_version !== REQUEST_API_VERSION) {
				Log(`E`, false, `Module load error: API version missmatch: ${info.name}:${info.version} expects API ${info.api_version}, vs hosts's API: ${REQUEST_API_VERSION}`);
				ipc.write(WORKER_SIGNALS.FAIL);
				process.exit(1);
			}

			// register module
			if(typeof MODULE_REG[info.name] !== "undefined") {
				throw `Module conflict: ${info.name} previously registered.`;
			}

			Log(`I`, true, `Pipeline:: register module: ${info.name}:${info.version}`);
			MODULE_REG[info.name] = module;
		}
	}

	/**
	 * 
	 * Establish pipeline
	 * 
	 */
	let pipeline = [] as Array<HalogenModule>;

	// load all modules into pipeline as sequence
	for(const mod_name of Server.pipeline) {
		// check if module was registered
		if(typeof MODULE_REG[mod_name] === "undefined") {
			Log(`E`, false, `Module not registered: ${mod_name}`);
			ipc.write(WORKER_SIGNALS.FAIL);
			process.exit(1);
		}

		pipeline.push(MODULE_REG[mod_name]);

		// link modules
		if(pipeline.length > 1) {
			pipeline[pipeline.length - 2].setNext(pipeline[pipeline.length - 1]);
			Log(`I`, true, `Pipeline:: Link [${pipeline[pipeline.length - 2].info().name}] --> [${pipeline[pipeline.length - 1].info().name}]`)
		}
	}


	/**
	 * Create the HTTP server
	 */
	let HTTP_SERVER: HttpServer | Http2SecureServer;

	if (Server.ssl === "true") {
		HTTP_SERVER = createSecureServer(serverSettings, (req, res): void => {
			try {
				HttpRequestHandler(req, res, Server, pipeline[0]);
			} catch (e) {
				Log(`E`, false, `Worker threw error: ${e}`);
				console.error(e);
			}
		});

		// TODO: move these values to config system
		HTTP_SERVER.on("session", (session) => {
			// set window size (prevents performance degredation bug)
			session.setLocalWindowSize(12 * 1024 * 1024);

			// Kill idle HTTP/2 sessions after e.g. 30s of no activity
			session.setTimeout(60 * 1000, () => {
				session.close();
			});
		});

		// additional security params (max header list size and concurrent streams)
		HTTP_SERVER.updateSettings({
			maxHeaderListSize: 80 * 1024, // 64 KiB
			maxConcurrentStreams: 1024
		});
	} else {
		HTTP_SERVER = createServer({ keepAlive: true }, (req, res): void => {
			try {
				HttpRequestHandler(req, res, Server, pipeline[0]);
			} catch (e) {
				Log(`E`, false, `Worker threw error: ${e}`);
				console.error(e);
			}
		});

		// additional security settings
		HTTP_SERVER.maxConnections = 1024; // or 128 if you're resource constrained
		HTTP_SERVER.headersTimeout = 15000; // 10–15s is usually enough for headers
		HTTP_SERVER.requestTimeout = 30000; // ALSO set this, covers full request lifetime
		HTTP_SERVER.keepAliveTimeout = 15000; // shorter idle keep-alive
		HTTP_SERVER.maxRequestsPerSocket = 100; // still fine, spread load
	}

	//set up listener
	try {
		HTTP_SERVER.listen(Server.workerport);
	} catch (e) {
		Log(`E`, false, `Failed to bind port ${Server.workerport}`);
		ipc.write(WORKER_SIGNALS.FAIL);
	}

	//set up websocket forwarding
	WsProxy(HTTP_SERVER, Server);

	// set up to recieve kill signals
	process.on("message", (message) => {
		if (message === "SIGTERM") {
			Log(
				`I`,
				true,
				`Recieved kill singnal. Closing servers.`,
				ServerLog(ipc, Config.logging.serverlog.path, Server.root)
			);
			HTTP_SERVER.close();
			process.exit(1);
		}
	});

	/**
	 * Main intercepts SIGINT, terminates workers
	 * Ignore these signals in the actual worker process
	 */
	process.on("SIGINT", () => {});
	process.on("SIGTERM", () => {
		process.exit(1);
	});

	/**
	 * Send successful startup to main thread
	 */
	Log(
		`I`,
		true,
		`Hello from worker ${process.env.WORKER_NUM}`,
		ServerLog(ipc, Config.logging.serverlog.path, Server.root)
	);
	ipc.write(WORKER_SIGNALS.LIVE);
}

//begin http request pipeline
function HttpRequestHandler(
	req: Http2ServerRequest | IncomingMessage,
	res: Http2ServerResponse | ServerResponse<IncomingMessage>,
	Server: Server,
	pipelineStart: HalogenModule
) {
	let explicitHeaders: ExplicitHeaders = {} as ExplicitHeaders;
	/**
	 * Define url explicit header
	 */
	let pathheader: string | string[] | undefined = req.headers[":path"];
	let url: string | undefined;
	if (Array.isArray(pathheader)) {
		console.warn(`WARN: Request :path header is an array. (Request class constructor).`);
	}

	/**
	 * Define / decode url
	 */
	//throw 400 if url still undefined
	url = req.url ?? (Array.isArray(pathheader) ? pathheader[0] : pathheader);
	if (url) {
		try {
			explicitHeaders.url = decodeURIComponent(url);
		} catch (e) {
			res.writeHead(400);
			res.end(
				PAGES.ERROR("400", "Malformed URL", "The url requested was formatted incorrectly.")
			);
			return;
		}
	} else {
		res.writeHead(400);
		res.end(
			PAGES.ERROR("400", "Malformed URL", "The url requested was formatted incorrectly.")
		);
		return;
	}

	/** define pathname */
	// Reveiw splitting method. There is likely a cleaner way to do this
	try {
		// case for root
		/**
		 * WARN: HARDCODED DELIMITER
		 */
		if (explicitHeaders.url.trim() === "/") {
			explicitHeaders.pathname = "/";
		} else {
			explicitHeaders.pathname = explicitHeaders.url.split("?")[0];
		}
	} catch (e) {
		res.writeHead(400);
		res.end(
			PAGES.ERROR("400", "Malformed URL", "The url requested was formatted incorrectly.")
		);
		return;
	}

	/**
	 * Define ip explicit header
	 */
	explicitHeaders.ip = req.socket.remoteAddress;

	/**
	 * Define useragent explicit header
	 */
	explicitHeaders.useragent = req.headers["user-agent"];

	/**
	 * Define host explicit header
	 */
	let host: string | string[] | undefined = req.headers["host"] ?? req.headers[":authority"];
	if (Array.isArray(host)) {
		console.warn(`WARN: Host header is an array.`);
		explicitHeaders.host = host[0];
	} else {
		explicitHeaders.host = host;
	}

	// normalize host header
	explicitHeaders.host = explicitHeaders.host ? normalizeHost(explicitHeaders.host) : undefined;

	/**
	 * Define scheme explicit header
	 */
	let scheme: string;
	if (req.headers[":scheme"]) {
		scheme = Array.isArray(req.headers[":scheme"])
			? req.headers[":scheme"][0]
			: req.headers[":scheme"];
	} else {
		if (Server.ssl === "true") {
			scheme = req.headers.upgrade ? "wss" : "https";
		} else {
			scheme = req.headers.upgrade ? "ws" : "http";
		}
	}
	explicitHeaders.scheme = scheme;

	/**
	 * DEFINE REQUEST AND SET LOGGING FUNCTION
	 */
	let request = new Request(explicitHeaders, req, res, Server, (info): void => {
		//Logging callback
		Log(
			`I`,
			false,
			LogFormat(Config.logging.accesslog.format, info),
			AccessLog(ipc, Config.logging.accesslog.path, Server.root)
		);
	});

	//set site config if applicable
	if (request.explicitHeaders.host) {
		request.setSite(hostnameMap[request.explicitHeaders.host]);
	}

	pipelineStart.run(request);

	/**
	 * Post-request handler
	 * All requests will terminate within the server's middleware
	 */
	request.res.on("finish", () => {});
}

function normalizeHost(h: string): string {
	return h.toLowerCase().split(":")[0].replace(/\.$/, "");
}
