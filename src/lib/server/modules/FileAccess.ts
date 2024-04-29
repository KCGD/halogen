import { Request } from "../Request";
import { HalogenModule, Next } from "../halogenModule";

/**
 * WORKFLOW:
 *  file exists? [404 / continue]
 *  halogen can access file? [401 / continue]
 *  file is in site's scope? [404 / continue]
 *  other (like cookie / session)
 *  continue
 * 
 *  for pages: have halogen have a set of default pages (it works / 404 / 401, etc)
 *  sites can provide overrides for these pages to server their own, otherwise defaults to halogen's pages
 */
function FileAccess(request:Request, next?:Next): void {
    (next)? next(request) : null;
}


export default new HalogenModule(FileAccess, {'isSource': false, 'isSync':false});