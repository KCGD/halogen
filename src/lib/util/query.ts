import { bgCyanBright, bgYellowBright } from "cli-color";

export function printProps(object:any, props: "all" | string[], offset: number, recursive?:boolean, highlight?:string[]): void {
    let proplist:string[] = [];

    /**
     * Define props
     */
    if(props === "all") {
        proplist = Object.keys(object);
    } else {
        proplist = props;
    }

    /**
     * Print props
     */
    for(const prop in proplist) {
        let thispropname = proplist[prop];
        let thisprop = object[thispropname];
        
        //offset
        process.stdout.write(make_offset(offset));

        // check
        if(!thisprop) {
            process.stdout.write(`[property not found: ${highlight_terms(thispropname, highlight)}]\n`);
            break;
        }

        /**
         * recurse if object, else print
         */
        //console.log(thispropname);
        process.stdout.write(`${highlight_terms(thispropname, highlight)}: `);

        //null
        if(thisprop === null) {
            process.stdout.write("null\n");
            continue;
        }

        // array
        if(Array.isArray(thisprop)) {
            //add offset
            process.stdout.write("\n");
            for(const item in thisprop) {
                process.stdout.write(`${make_offset(offset+2)}${highlight_terms(thisprop[item], highlight)},\n`);
            }
            continue;
        }

        // object
        if(typeof thisprop === "object" && recursive) {
            process.stdout.write("\n");
            printProps(thisprop, "all", offset+2, true, highlight);
            continue;
        } else if(!recursive && typeof thisprop === "object") {
            process.stdout.write("object sub-property\n");
            continue;
        }

        //value
        process.stdout.write(`${highlight_terms(object[thispropname], highlight)}\n`);
    }
}

/**
 * Highlight terms in string
 * @param str 
 * @param terms 
 */
function highlight_terms(str:string, terms?:string[]): string {
    // if no terms provided, return base string
    if(typeof terms === "undefined") {
        return str;
    }

    // else iterate over terms
    for(const term of terms) {
        let split = str.split(term);

        if(split.length < 2) {
            // no term in string
            continue;
        }

        // term exists. join split by highlighted term
        str = split.join(bgCyanBright(term));
    }

    return str;
}

function make_offset(length:number): string {
    let str = "";
    for(let i=0; i < length; i++) {
        str += " ";
    }
    return str;
}