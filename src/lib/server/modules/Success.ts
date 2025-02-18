import { Request } from "../Request";
import { HalogenModule, Next } from "../halogenModule";


function success(request:Request, next?:Next): void {
    console.log("writehead", request.statusCode);

    /**
     * REQUEST FINISH
     */
}

export default new HalogenModule(success, {isSource: false, isSync: false});