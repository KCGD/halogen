export function printProps(object:any, props: "all" | string[], offset: number, recursive?:boolean): void {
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
            process.stdout.write(`[property not found: ${thispropname}]\n`);
            break;
        }

        /**
         * recurse if object, else print
         */
        //console.log(thispropname);
        process.stdout.write(`${thispropname}: `);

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
                process.stdout.write(`${make_offset(offset+2)}${thisprop[item]},\n`);
            }
            continue;
        }

        // object
        if(typeof thisprop === "object" && recursive) {
            process.stdout.write("\n");
            printProps(thisprop, "all", offset+2, true);
            continue;
        } else if(!recursive && typeof thisprop === "object") {
            process.stdout.write("object sub-property\n");
            continue;
        }

        //value
        process.stdout.write(`${object[thispropname]}\n`);
    }
}


function make_offset(length:number): string {
    let str = "";
    for(let i=0; i < length; i++) {
        str += " ";
    }
    return str;
}