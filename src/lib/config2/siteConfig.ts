import { z } from "zod";
import { Log } from "../util/debug";
import { boolString } from "./halogenConfig";

/**
 * Define schemas for config validation
 */
export const BoolStringSchema = z.union([z.literal("true"), z.literal("false")]);
export const SiteForwardSchema = z.record(z.string(), z.string());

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
    forwards: SiteForwardSchema.optional(),
    forwards_ws: SiteForwardSchema.optional(),
    AllowIndexing: z.array(z.string()).optional(),
  });


/* TYPE DEFINITIONS FOR SITE CONFIG */
export type SiteConfig = {
    name:string;
    enabled: boolString
    hostnames:string[];
    defaultPagePriority:string[];
    root:string;
    default:string;
    forwards: SiteForward;
    forwards_ws: SiteForward;
    AllowIndexing: string[];
}



/* Site (and websocket) Forwards */
export type SiteForward = { [key: string]: string; }

export function ValidateSiteConfig(config:any): SiteConfig {
    let obj:any = {};

    //iterate props - infers "site" object
    let props = Object.keys(config.site);
    for(let i = 0; i < props.length; i++) {
        let prop = props[i];
        let propvalue:any = config.site[prop];

        switch(prop) {
            case "name":
            case "enabled":
            case "hostnames":
            case "defaultPagePriority":
            case "root":
            case "default":
            case "AllowIndexing":
                obj[prop] = propvalue;
            break;

            //forwards
            case "forwards": {
                let forwards = Object.keys(propvalue);
                obj[prop] = {};
                for(let ii = 0; ii < forwards.length; ii++) {
                    obj[prop][forwards[ii]] = propvalue[forwards[ii]];
                }
            } break;

            //websocket forwards
            case "forwards_ws": {
                let forwards = Object.keys(propvalue);
                obj[prop] = {};
                for(let ii = 0; ii < forwards.length; ii++) {
                    obj[prop][forwards[ii]] = propvalue[forwards[ii]];
                }
            } break;

            default:
                Log(`W`, false, `Unknown property "${prop}" in site config`);
                obj[prop] = config[prop];
        }   
    }

    /**
     * Do verifications on config
     */
    const test = SiteConfigSchema.safeParse(obj);
    if(!test.success) {
        let errors = test.error.issues.map((issue) => {
            return `|\t${issue.message}. Reading property [${issue.path.join('.')}]`
        })
        throw (`${errors.join('\n')}`);
    }

    //return config
    return obj as SiteConfig;
}