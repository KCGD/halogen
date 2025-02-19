/**
 * This module is responsible for validating urls and denying ones that are malformed / malicious
 */

import isURL from "validator/lib/isURL";
import { Log } from "../../util/debug";
import { Request } from "../Request";
import { HalogenModule, Next } from "../halogenModule";
import validator from "validator";

//consts
const MAX_URL_SIZE:number = 2048;

function ValidateUrl(request:Request, next?:Next): void {
    request.timings.push(["ValidateUrl", new Date()]);
    if(! (request.explicitHeaders.url || request.explicitHeaders.host)) {
        request.res.writeHead(400);
        request.res.end("400 - Bad request (Malformed URL 1)");

        request.logger({
            "ip": request.explicitHeaders.ip,
            "request": request.explicitHeaders.url,
            "resbytes": "0",
            "rescode": "400",
            "useragent": request.explicitHeaders.useragent,
        })
    } else {
        let url = `${request.explicitHeaders.scheme}://${request.explicitHeaders.host}${encodeURI(request.explicitHeaders.url)}`;
        let valid:boolean = validator.isURL(url, {
            "protocols": ["http", "https", "ws", "wss", "ftp"],
            "require_protocol": true,
            "require_valid_protocol": true,
            "require_host": true,
            "allow_query_components": true,
            "require_tld": false,
        })
        if(! valid) {
            request.res.writeHead(400);
            request.res.end(`400 - Bad request (Malformed URL 2) ${url}`);

            request.logger({
                "ip": request.explicitHeaders.ip,
                "request": request.explicitHeaders.url,
                "resbytes": "0",
                "rescode": "400",
                "useragent": request.explicitHeaders.useragent
            })
        } else {
            next? next(request) : undefined;
        }
    }
}


export default new HalogenModule(ValidateUrl, {isSource: false, isSync: false});