import { Request } from "../Request";
import { HalogenModule, Next } from "../halogenModule";


function success(request:Request, next?:Next): void {
    //consolodate transformers
    //console.log(request.streamTransformers);
    //console.log(`---- begin the loopy thing ----------`);

    for(let i = 0; i < request.streamTransformers.length; i++) {
        if(request.streamTransformers[i+1]) {
            request.streamTransformers[i].pipe(request.streamTransformers[i+1]);
        }
    }

    //console.log(request.streamTransformers);

    // source stream --> first tranformer --> 2nd --> final
    // final --> response

    //pipe end of transformer array to request
    console.log("writehead", request.statusCode);
    //request.res.writeHead(request.statusCode);
    request.streamTransformers[request.streamTransformers.length - 1].pipe(request.res);


    /**
     * REQUEST FINISH
     */
}

export default new HalogenModule(success, {isSource: false, isSync: false});