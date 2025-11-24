import { Log } from "../util/debug";


/**
 * 
 * 
 * Currently, halogen uses the config schema defined in these types for runtime, but validates against the schema defined in halogneConfigSchema.ts
 * TODO::
 *  Move primary halogen config to that inferred by the schema
 * 
 */

/* ------------- START TYPEDEFS -------------*/
export type HalogenConfig = {
    'halogen': Halogencfg;
    'servers': {[key:string]: Server};
    'logging': Logging;
    'http': Http;
}
export type Proptypes = "halogen" | "server" | "http" | "logging"; //allowed base properties in config file

//halogen options
export type Halogencfg = {
    workerTargetUser: string;
    defaultEditor: string;
}

//server options
export type Server = {
    enabled: boolString;
    root:string | "none";
    port: numString;
    workerport: numString;
    ssl: boolString;
    allowHttp1: boolString | undefined;
    acceptHosts: string | "all";
    workers: numString;
    redirect: redirect_config | undefined;
    ratelimit: rl_config | undefined;
    ssl_config:ssl_config | undefined;
    security:securityOpts | undefined;
}
/**
 * Redirection params
 */
type redirect_config = {
    uri: string;
    code: numString;
    exclude_hostnames?: Array<string>
}
/**
 * Rate limit params
 */
type rl_config = {
    window:numString;
    limit:numString;
}
/**
 * SSL parameters
 */
type ssl_config = {
    cert: string;
    key: string;
    ca: string;
}
/**
 * TLS parameters
 */
type securityOpts = {
    TLS: Sec_TLS_opts | undefined;
    SSL: Sec_SSL_opts | undefined;
    "Strict-Transport-Security": string | undefined;
    useCipherList: boolString;
    ciphers: string[];
}
type Sec_TLS_opts = {
    "1.3": boolString;
    "1.2": boolString;
    "1.1": boolString;
    "1.0": boolString;
}
type Sec_SSL_opts = {
    "3.0": boolString;
    "2.0": boolString;
}

/**
 * Logging parameters
 */
// Compression snapshots
export enum CompressionMetric {
    size_kb = "size_kb",
    size_mb = "size_mb",
    size_gb = "size_gb",
    age_min = "age_min",
    age_hrs = "age_hrs",
    age_day = "age_day",
    age_mon = "age_mon",
    age_yrs = "age_yrs",
    num_ent = "num_ent"
}
export enum CompressionMetricComparator {
    gt = "gt",
    gte = "gte"
}
export type CompressionMetricParams = {
    metric: CompressionMetric;
    comparator: CompressionMetricComparator;
    value: numString | number;
}
export type CompressionParameters = {
    path: string;
    name: string;
    command: string;
    metric: CompressionMetricString;
    check_interval_S: numString;
}

// Log options
export type LogParameters = {
    format: string | "any";
    path: string;
    fileFormat: string;
    compression: CompressionParameters | undefined;
}
export type Logging = {
    [key:string]: LogParameters;
}

/**
 * Http options
 */
export type Http = {
    signature: string | undefined;
}

export type boolString = "true" | "false";
export type CompressionMetricString = string;
export type numString = string;
/* ------------- END TYPEDEFS -------------*/

// import schema
import { HalogenConfigSchema } from "./halogenConfigSchema";

/**
 * ValidateConfig converts an object returned from the parser to a halogen config object
 * @param config object returned from parser
 * @returns halogen config object
 */
export function ValidateConfig(config:any): HalogenConfig {
    let obj:any = {};

    //iterate props
    let props = Object.keys(config);
    for(let i = 0; i < props.length; i++) {
        let prop = props[i];
        let proptype:Proptypes = prop.split("_")[0] as Proptypes;
        let propname = prop.split("_")[1];

        switch (proptype) {
            case "halogen": {
                obj["halogen"] = config[prop];
            } break;

            case "server": {
                if(!obj["servers"]) {
                    obj["servers"] = {};
                }
                obj.servers[propname] = config[prop];
            } break;

            case "logging": {
                obj["logging"] = config[prop];
            } break;

            case "http": {
                obj["http"] = config[prop];
            } break;

            /**
             * special parsing cases
             */

            default:
                Log(`W`, false, `Unknown property "${prop}" in config`);
                obj[prop] = config[prop];
        }
    }

    /**
     * Do verifications on config
     */
    const test = HalogenConfigSchema.safeParse(obj);
    if(!test.success) {
        let errors = test.error.issues.map((issue) => {
            return `|\t${issue.message}. Reading property [${issue.path.join('.')}]`
        })
        throw (`${errors.join('\n')}`);
    }

    //return config
    return obj as HalogenConfig;
}