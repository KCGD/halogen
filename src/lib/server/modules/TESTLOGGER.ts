import { Log } from "../../util/debug";
import { Request } from "../Request";
import { HalogenModule, Next } from "../halogenModule";

function LOGTEST(request:Request, next?:Next): void {
    (next)? next(request):null;
    request.logger({"host": request.req.headers[":authority"], "ip": request.req.socket.remoteAddress, "rescode": "302", "request": request.req.url, "resbytes": "0", "useragent": request.req.headers["user-agent"]});
}

export default new HalogenModule(LOGTEST, {isSource: false, isSync: false});
