import { escape } from "validator";
import { Log } from "../../util/debug";
import { Request } from "../Request";
import { HalogenModule, Next } from "../halogenModule";

function Sanitize(request:Request, next?:Next): void {
    console.log(`url: ${request.explicitHeaders.url}`);
    let url = new URL(`${request.explicitHeaders.scheme}://${request.explicitHeaders.host}${encodeURI(request.explicitHeaders.url)}`);

    //perform sanitization
    for(const [key, value] of url.searchParams) {
        url.searchParams.set(key, escape(value));
    }

    //re-assign sanitized url
    request.explicitHeaders.url = `${url.pathname}${url.search}`;

    //forward request
    (next)? next(request) : null;
}

export default new HalogenModule(Sanitize, {isSource: false, isSync: false});
