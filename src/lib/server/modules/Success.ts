import { Request } from "../Request";
import { HalogenModule, Next } from "../halogenModule";


function success(request:Request, next?:Next): void {
    request.timings.push(["Sucess", new Date()]);
    console.log("writehead", request.statusCode);

    /**
     * REQUEST FINISH
     */
}

export default new HalogenModule(success, {isSource: false, isSync: false, name: "Success"});