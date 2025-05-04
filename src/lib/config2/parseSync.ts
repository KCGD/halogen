import { basename } from "path";
import { createReadStream, readFileSync } from "fs";
import { genString, Log } from "../util/debug";
import { createInterface } from "readline";
import { red } from "cli-color";

const VAR_PATH_DELIM = ".";
const STRING_FORMAT_KEYWORD = "fmt ";
const VAR_INITIATOR = "$";

/**
 * parseSync - synchronously parse through a config file
 * @param path file path to the config file 
 * @returns object representation of the parsed file (or nothing if parsing fails)
 */
export function parseSync(path:string): any {
    let config:any = {};
    let propertyline:string[] = [];
    let assignmentHistory:any[] = [];

    //switches
    let parsingArrayDepth:number = 0;

    let file:string[] = readFileSync(path).toString().split('\n');
    for(let i = 0; i < file.length; i++){
        let line:string = file[i].replace('\n', '');

        //trim line until first character
        line = line.replace(/^\s+/, '');

        //ignore commented lines
        line = line.split("#")[0];

        //ignore empty lines
        if (line.trim() === ''){}

        //descend into property
        else if(line.endsWith("{")) {
            let prop:RegExpMatchArray | null = line.match(/(\w+)\s*{/);
            if(prop && prop[1]) {
                propertyline.push(prop[1]);
            } else {
                throwParseError("Parsing error", path, i, line);
            }
        }

        //end property
        else if(line.endsWith("}")) {
            if(propertyline.length > 0) {
                propertyline.pop()
            } else {
                throwParseError("Unexpexted closure", path, i, line);
            }
        }

        //start parsing array
        else if (line.endsWith("[")) {
            let prop:RegExpMatchArray | null = line.match(/(\w+)\s*\[/);
            if(prop && prop[1]) {
                propertyline.push(prop[1]);
                parsingArrayDepth++;
            } else {
                throwParseError("Parsing error", path, i, line);
            }
        }

        //end parsing array
        else if (line.endsWith("]")) {
            if(propertyline.length > 0) {
                propertyline.pop();
                parsingArrayDepth--;
            } else {
                throwParseError("Unexpexted array closure", path, i, line);
            }
        }

        /**
         * Array parse
         */
        else if (parsingArrayDepth > 0) {
            let split:string[] = lineSepatare(line);

            
            /**
             * Sub in variables if not a fmt string
             * TODO: Fix redundant code block.
             *  This code is identical to normal vairable handling except for split index. This can be a function
             */
            if(!split[0].startsWith(STRING_FORMAT_KEYWORD) && split[0].includes(VAR_INITIATOR)){
                try {
                    split[0] = pullInVariables(split[0], config, assignmentHistory);
                } catch (e) {
                    throwParseError(String(e), path, i+1 ,split[0]);
                }
            } else if(split[0].startsWith(STRING_FORMAT_KEYWORD)) {
                let propfmtsplit = split[0].split(STRING_FORMAT_KEYWORD);
                propfmtsplit.shift(); //remove first occurence
                split[0] = propfmtsplit.join(STRING_FORMAT_KEYWORD);
            }

            propertyline.reduce((nested, prop, index, arr) => {
                if (index === arr.length - 1) {
                    // If it's the last property in the line
                    nested[prop] = nested[prop] || [];
                    nested[prop].push(split[0]);

                    // push to history
                    assignmentHistory.push(split[0]);
                } else {
                    nested[prop] = nested[prop] || [];
                    return nested[prop];
                }
            }, config);
        }

        
        /**
         * Property parse
         */
        else {
            let split:string[] = lineSepatare(line);
            if(!split[0]) {
                throwParseError("Expected property definition", path, i, line);
            } else if (!split[1]) {
                throwParseError("Expected property value", path, i, line);
            } else {
                /**
                 * Sub in variables if not a fmt string
                 */
                if(!split[1].startsWith(STRING_FORMAT_KEYWORD) && split[1].includes(VAR_INITIATOR)){
                    try {
                        split[1] = pullInVariables(split[1], config, assignmentHistory);
                    } catch (e) {
                        throwParseError(String(e), path, i+1 ,split[1]);
                    }
                } else if(split[1].startsWith(STRING_FORMAT_KEYWORD)) {
                    let propfmtsplit = split[1].split(STRING_FORMAT_KEYWORD);
                    propfmtsplit.shift(); //remove first occurence
                    split[1] = propfmtsplit.join(STRING_FORMAT_KEYWORD);
                }

                propertyline.reduce((nested, prop, index, arr) => {
                    if (index === arr.length - 1) {
                        // If it's the last property in the line
                        nested[prop] = nested[prop] || {};
                        nested[prop][split[0]] = split[1];
                        // push to history
                        assignmentHistory.push(nested[prop][split[0]]);
                    } else {
                        nested[prop] = nested[prop] || {};
                        return nested[prop];
                    }
                }, config);
            }
        }
    }

    return config;
}


/**
 * lineSeparate - given a line with a separator (tabs or spaces), split to an array of [property, value]
 * @param line line to be parsed
 * @returns array of [property, value]
 */
function lineSepatare(line:string): string[] {
    let split = line.replace(/\t+/g, '\t').split('\t');
    for(let i=0; i < split.length; i++) {
        split[i] = split[i].trim();
    }
    return split;
}

/**
 * Substitute variables into a line
 * @param line 
 * @param config 
 * @param assignmentHistory 
 * @returns 
 */
function pullInVariables(line:string, config:any, assignmentHistory:any[]): string {
    // get vars from string
    let vars:string[] = parseVars(line);
    let data = {};

    //iterate vars and pull to data object
    for(let i=0; i < vars.length; i++) {
        let thisvar = vars[i];
        let path = thisvar.split(VAR_PATH_DELIM);
        let currentObject = config;

        /**
         * Up-reference variables ($#^)
         *  pulls in value from # assignments back
         *  check if assignment exists
         */
        if(thisvar.endsWith("^")) {
            let up = parseFloat(thisvar.split("^")[0]);
            if(Number.isNaN(up) || !Number.isInteger(up)) {
                throw `Unexpected non-integer value in up-reference: ${thisvar}`;
            }

            let upval = assignmentHistory[assignmentHistory.length - up];
            if(typeof upval === "undefined") {
                throw `Unbound up-reference ${up}.`;
            }

            // insert the upref value
            line = line.split(`${VAR_INITIATOR}${thisvar}`).join(upval);
        }

        /**
         * Normal variable
         */
        else {
            for(let ii=0; ii<path.length; ii++) {
                if(currentObject[path[ii]]) {
                    currentObject = currentObject[path[ii]];
                } else {
                    throw `Unbound variable ${vars[i]}.`;
                }
            }

            // currentObject should be the desired value (position in config) at this point.
            line = line.split(`${VAR_INITIATOR}${thisvar}`).join(currentObject);
        }
    }

    return line;
}

/**
 * Parse variable names out of a line
 * once initiator found "$", scan until illegal (or break) char found.
 * illegal chars stop parsing and return, not being included
 * break chars do the same but ARE included in the result string
 * @param str 
 * @returns 
 */
function parseVars(str:string): string[] {
    // chars to automatically stop parsing var name.
    // this prevents parsing edgecases, like ^.
    let break_chars = ["^"];
    const activator:string = VAR_INITIATOR;
    let activated:boolean = false;
    let vartmp:string = "";
    let vars:string[] = [];

    for(let i=0; i < str.length; i++) {
        if(activated) {
            // check if character is valid for var name.
            if(isValidVarChar(str[i])) {
                vartmp += str[i];

                // check for break chars (stops parsing)
                // acts like invalid char, but pushes current char to var name
                if(break_chars.includes(str[i])) {
                    vars.push(vartmp);
                    vartmp = "";
                    activated = false;
                } 
            } else {
                // if not, flush and deactivate (stop parsing)
                vars.push(vartmp);
                vartmp = "";
                activated = false;
            }
        }
        if(str[i] === activator) {
            activated = true;
        }
    }

    // push unterminated var
    if(vartmp.length) {
        vars.push(vartmp);
    }

    return vars;
}

/**
 * Is valid char to be in variable name
 * @param char 
 * @returns 
 */
function isValidVarChar(char:string): boolean {
    let specialChars:string[] = [".", "_","^"]; // non-alphanumeric chars which are allowed regardless
    let code:number = char.charCodeAt(0);
    return (
        (code > 47 && code < 58) ||        // 0-9
        (code > 64 && code < 91) ||        // A-Z
        (code > 96 && code < 123) || specialChars.includes(char)       // a-z
    )
}

//parse error
/**
 * throwParseError helps with logging and diagnosing parsing errors
 * @param reason what went wrong during parsing
 * @param path path to the config file
 * @param linenumber
 * @param line 
 */
function throwParseError(reason:string, path:string, linenumber:number, line:string): void {
    //Log(`E`, false, `${reason} at ${basename(path)}(${linenumber.toString()}) while parsing "${line}"`);

    // find error line
    let l=1;
    let error_line:string;
    let reader = createInterface(createReadStream(path)).on('line', (line) => {
        if(l === linenumber) {
            error_line = line.replace(/\t/g, "    ");
        }
        l++;
    })

    reader.on("close", () => {
        let linechar = error_line.split(line)[0].length;
        let error_string = `${linenumber} |    ${error_line}`;
        Log(`E`, false, `Encountered parsing error`);
        console.error(`${path}:${linenumber}:${linechar} - error: ${reason}`);
        console.error(error_string);
        console.error(`${genString(' ', error_string.split(line)[0].length)}${genString(red('^'), line.length)}`);
        process.exit(1);
    })
}