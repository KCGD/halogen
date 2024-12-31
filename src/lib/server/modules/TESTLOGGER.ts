import { Log } from "../../util/debug";
import { Request } from "../Request";
import { HalogenModule, Next } from "../halogenModule";

function LOGTEST(request:Request, next?:Next): void {
    request.logger({"host": request.req.headers.host, "rescode": "302", "request": request.req.url, "resbytes": "0", "useragent": request.req.headers["user-agent"]});
    (next)? next(request):null;
}

export default new HalogenModule(LOGTEST, {isSource: false, isSync: false});
