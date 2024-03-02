/**
 * This module is responsible for validating urls and denying ones that are malformed / malicious
 */

import isURL from "validator/lib/isURL";
import { Log } from "../../util/debug";
import { Request } from "../Request";
import { HalogenModule, Next } from "../halogenModule";


//consts
const MAX_URL_SIZE:number = 2048;
const ILLEGAL_CHAR = new RegExp("[^a-zA-Z0-9\-._~:/?#[\]@!$&'()*+,;=]");


function ValidateUrl(request:Request, next?:Next): void {
    let protocol = request.req.headers;
    console.log(request.req.headers);
    next? next(request) : undefined;
}


export default new HalogenModule(ValidateUrl, {isSource: false, isSync: false});