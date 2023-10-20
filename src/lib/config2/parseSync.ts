import { readFileSync } from "fs";
import { Log } from "../util/debug";
import { basename } from "path";


export function parseSync(path:string): any {
    let config:any = {};
    let propertyline:string[] = [];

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
                //Log(`I`, true, `Parser: create property "${prop[1]}" in "${propertyline.join('.')}"`);
                propertyline.push(prop[1]);
            } else {
                throwParseError("Parsing error", path, i, line);
            }
        }

        //end property
        else if(line.endsWith("}")) {
            if(propertyline.length > 0) {
                //Log(`I`, true, `Parser: close property "${propertyline[propertyline.length-1]}"`);
                propertyline.pop()
            } else {
                throwParseError("Unexpexted closure", path, i, line);
            }
        }

        //property parse
        else {
            let split:string[] = lineSepatare(line);
            if(!split[0]) {
                throwParseError("Expected property definition", path, i, line);
            } else if (!split[1]) {
                throwParseError("Expected property value", path, i, line);
            } else {
                //Log(`I`, true, `assign property "${split[0]}" value of "${split[1]}" in "${propertyline.join('.')}"`);
                // eval(`${['config'].concat(propertyline).join('.')}["${split[0]}"] = "${split[1]}"`);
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


//splits line with x amount of tabs into [property, value]
function lineSepatare(line:string): string[] {
    return line.replace(/\t+/g, '\t').split('\t');
}


//parse error
function throwParseError(reason:string, path:string, linenumber:number, line:string): void {
    Log(`E`, false, `${reason} at ${basename(path)}(${linenumber.toString()}) while parsing "${line}"`);
    process.exit(1);
}