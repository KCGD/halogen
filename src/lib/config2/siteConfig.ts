import { Log } from "../util/debug";

/* TYPE DEFINITIONS FOR SITE CONFIG */
export type SiteConfig = {
    name:string;
    hostnames:string[];
    defaultPagePriority:string[];
    root:string;
    default:string;
    forwards: SiteForward;
    AllowIndexing: string[];
}

/* Site Forwards */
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
            case "hostnames":
            case "defaultPagePriority":
            case "root":
            case "default":
            case "AllowIndexing":
                obj[prop] = propvalue;
            break;
            
            //capture sites by hostname (split by "," or ", ")
            // case "hostnames": {
            //     obj[prop] = propvalue.replace(/ /g, "").split(",");
            // } break;

            //forwards
            case "forwards": {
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

    //return config
    return obj as SiteConfig;
}