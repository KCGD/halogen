import { z } from "zod";
import { Log } from "../util/debug";
import { boolString } from "./halogenConfig";
import { ModuleConfigSchema } from "./pluginSchema";

/**
 * Mist schemas
 */
export const HTTPMethodEnumSchema = z.enum([
	"GET",
	"HEAD",
	"POST",
	"PUT",
	"PATCH",
	"DELETE",
	"OPTIONS",
	"CONNECT",
	"TRACE",
	"QUERY"
]);
export type HTTPMethodEnum = z.infer<typeof HTTPMethodEnumSchema>;


/**
 * Define schemas for config validation
 */
export const BoolStringSchema = z.union([z.literal("true"), z.literal("false")]);
export const SiteForwardSchema = z.record(z.string(), z.string());
export const SslConfigSchema = z.record(z.string(), z.string());
export const HeadersConfigSchema = z.record(z.string(), z.string());
export const FallbacksConfigSchema = z.record(z.string(), z.string());

/**
 *
 * Similarly to halogenConfig, this schema is currently only used for validation. The actual server uses the defined types.
 * TODO::
 *  Move site config to type inferred from schema
 *
 */
export const SiteConfigSchema = z.object({
	name: z.string(),
	enabled: BoolStringSchema,
	hostnames: z.array(z.string()),
	defaultPagePriority: z.array(z.string()),
	root: z.string(),
	default: z.string(),
	follow_symlinks: z.string().optional(),
	allow_dangerous_extensions: z.string().optional(),
	dangerous_extension_override: z.array(z.string()).optional(),
	forwards: SiteForwardSchema.optional(),
	forwards_ws: SiteForwardSchema.optional(),
	AllowIndexing: z.array(z.string()).optional(),
	ssl_config: SslConfigSchema.optional(),
	headers: HeadersConfigSchema.optional(),
	fallbacks: FallbacksConfigSchema.optional(),
	module_config: ModuleConfigSchema.optional(),
	cgi_strict: z.record(
		z.string(), // path
		z.partialRecord(	// METHOD: executable path
			HTTPMethodEnumSchema, 
			z.object({
				"exec": z.string(),
				"parameters": z.array(z.string()).optional(),
				"args": z.array(z.string()).optional(),
				"cwd": z.string().optional()
			}))
	).optional()
});

/* TYPE DEFINITIONS FOR SITE CONFIG */
export type SiteConfig = {
	name: string;
	enabled: boolString;
	hostnames: string[];
	defaultPagePriority: string[];
	root: string;
	default: string;
	follow_symlinks?: boolString;
	allow_dangerous_extensions?: boolString;
	dangerous_extension_override?: string[];
	forwards?: SiteForward;
	forwards_ws?: SiteForward;
	AllowIndexing: string[];
	ssl_config?: {
		cert?: string;
		key?: string;
		ca?: string;
	};
	headers?: { [key: string]: string };
	fallbacks?: { [key: string]: string };
	module_config?: { [key: string]: any };
	cgi_strict?: Record<
		string,
		Partial<Record<
			z.infer<typeof HTTPMethodEnumSchema>, 
			{
				"exec": string;
				"parameters"?: string[];
				"args"?: string[];
				"cwd"?: string;
			}
		>>
	>;
};

/* Site (and websocket) Forwards */
export type SiteForward = { [key: string]: string };

export function ValidateSiteConfig(config: any): SiteConfig {
	let obj: any = {};

	//iterate props - infers "site" object
	let props = Object.keys(config.site);
	for (let i = 0; i < props.length; i++) {
		let prop = props[i];
		let propvalue: any = config.site[prop];

		switch (prop) {
			case "name":
			case "enabled":
			case "hostnames":
			case "defaultPagePriority":
			case "root":
			case "default":
			case "AllowIndexing":
			case "follow_symlinks":
			case "allow_dangerous_extensions":
			case "dangerous_extension_override":
			case "cgi_strict":
				obj[prop] = propvalue;
				break;

			//forwards
			case "forwards":
			case "forwards_ws":
			case "ssl_config":
			case "headers":
			case "fallbacks":
				{
					let forwards = Object.keys(propvalue);
					obj[prop] = {};
					for (let ii = 0; ii < forwards.length; ii++) {
						obj[prop][forwards[ii]] = propvalue[forwards[ii]];
					}
				}
				break;

			default:
				Log(`W`, false, `Unknown property "${prop}" in site config`);
				obj[prop] = config[prop];
		}
	}

	/**
	 * Do verifications on config
	 */
	const test = SiteConfigSchema.safeParse(obj);
	if (!test.success) {
		let errors = test.error.issues.map((issue) => {
			return `|\t${issue.message}. Reading property [${issue.path.join(".")}]`;
		});
		throw `${errors.join("\n")}`;
	}

	//return config
	return obj as SiteConfig;
}
