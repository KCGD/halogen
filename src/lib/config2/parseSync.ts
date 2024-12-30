import { basename } from "path";
import { readFileSync } from "fs";
import { Log } from "../util/debug";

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

        //add to array
        else if (parsingArrayDepth > 0) {
            let split:string[] = lineSepatare(line);
            propertyline.reduce((nested, prop, index, arr) => {
                if (index === arr.length - 1) {
                    // If it's the last property in the line
                    nested[prop] = nested[prop] || [];
                    nested[prop].push(split[0]);
                } else {
                    nested[prop] = nested[prop] || [];
                    return nested[prop];
                }
            }, config);
        }

        //property parse
        else {
            let split:string[] = lineSepatare(line);
            if(!split[0]) {
                throwParseError("Expected property definition", path, i, line);
            } else if (!split[1]) {
                throwParseError("Expected property value", path, i, line);
            } else {
                // sub in variables
                // if format string not specified
                if(!split[1].startsWith(STRING_FORMAT_KEYWORD) && split[1].includes(VAR_INITIATOR)){
                    try {
                        split[1] = pullInVariables(split[1], config);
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

function pullInVariables(line:string, config:any): string {
    // get vars from string
    let vars:string[] = parseVars(line);
    let data = {};

    //iterate vars and pull to data object
    for(let i=0; i < vars.length; i++) {
        let thisvar = vars[i];
        let path = thisvar.split(VAR_PATH_DELIM);
        let currentObject = config;

        for(let ii=0; ii<path.length; ii++) {
            if(currentObject[path[ii]]) {
                currentObject = currentObject[path[ii]];
            } else {
                throw `variable ${vars[i]} not found in config object. (was it defined yet?)`;
            }
        }

        // currentObject should be the desired value (position in config) at this point.
        line = line.split(`${VAR_INITIATOR}${thisvar}`).join(currentObject);
    }

    return line;
}

function parseVars(str:string): string[] {
    const activator:string = VAR_INITIATOR;
    let activated:boolean = false;
    let vartmp:string = "";
    let vars:string[] = [];
    for(let i=0; i < str.length; i++) {
        if(activated) {
            if(isAlphaNumeric(str[i])) {
                vartmp += str[i];
            } else {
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

function isAlphaNumeric(char:string): boolean {
    let specialChars:string[] = [".", "_"];
    let code:number = char.charCodeAt(0);
    if(
        (code > 47 && code < 58) ||        // 0-9
        (code > 64 && code < 91) ||        // A-Z
        (code > 96 && code < 123) || specialChars.includes(char)       // a-z
    ) {
        return true;
    }
    return false;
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
    Log(`E`, false, `${reason} at ${basename(path)}(${linenumber.toString()}) while parsing "${line}"`);
    process.exit(1);
}