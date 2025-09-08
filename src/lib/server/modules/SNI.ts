

import { Request } from "../Request";
import { HalogenModule, Next } from "../halogenModule";


function SNI(request:Request, next?:Next): void {

}


export default new HalogenModule(SNI, {isSource: false, isSync: false, name: "SNI"});