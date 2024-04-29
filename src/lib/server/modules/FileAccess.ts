import { Request } from "../Request";
import { HalogenModule, Next } from "../halogenModule";


function FileAccess(request:Request, next?:Next): void {
    (next)? next(request) : null;
}


export default new HalogenModule(FileAccess, {'isSource': false, 'isSync':false});