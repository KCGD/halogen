import { basename } from "path";
import { readFileSync } from "fs";
import { Log } from "../util/debug";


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
    return line.replace(/\t+/g, '\t').split('\t');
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