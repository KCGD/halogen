/**
 * This module is responsible for validating urls and denying ones that are malformed / malicious
 */

import { Log } from "../../util/debug";
import { Request } from "../Request";
import { HalogenModule, Next } from "../halogenModule";


//consts
const MAX_URL_SIZE:number = 2048;
const ILLEGAL_CHAR = new RegExp("[^a-zA-Z0-9\-._~:/?#[\]@!$&'()*+,;=]");


function ValidateUrl(request:Request, next?:Next): void {
    
}


export default new HalogenModule(ValidateUrl, {isSource: false, isSync: false});