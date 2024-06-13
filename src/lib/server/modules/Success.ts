import { Request } from "../Request";
import { HalogenModule, Next } from "../halogenModule";


function success(request:Request, next?:Next): void {
    request.res.writeHead(200);
    request.res.end(`serve: ${request.req.url}`);
}

export default new HalogenModule(success, {isSource: false, isSync: false});