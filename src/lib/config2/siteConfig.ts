import { Log } from "../util/debug";

/* TYPE DEFINITIONS FOR SITE CONFIG */
export type SiteConfig = {
    name:string;
    hostnames:string[];
    root:string;
    default:string;
    forwards: SiteForward[];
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
            case "root":
            case "default":
                obj[prop] = propvalue;
            break;
            
            //capture sites by hostname (split by "," or ", ")
            case "hostnames": {
                obj[prop] = propvalue.replace(/ /g, "").split(",");
            } break;

            //forwards
            case "forwards": {
                obj[prop] = [];
                let forwards = Object.keys(propvalue);
                for(let ii = 0; ii < forwards.length; ii++) {
                    let forwardRule:SiteForward = {};
                    forwardRule[forwards[ii]] = propvalue[forwards[ii]];
                    obj[prop].push(forwardRule);
                }
            } break;

            default:
                Log(`W`, false, `Unknown property "${prop}" in site config`);
        }   
    }

    //return config
    return obj as SiteConfig;
}