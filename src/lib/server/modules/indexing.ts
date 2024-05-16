/**
 * Module handles directory indexing
 */

import { Request } from "../Request";
import { HalogenModule, Next } from "../halogenModule";


function Indexing(request:Request, next?:Next): void {
    request.res.writeHead(200);
    request.res.end("yippeee!!");
}

export default new HalogenModule(Indexing, {isSource: false, isSync: false});