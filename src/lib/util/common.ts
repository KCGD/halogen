import { Log } from "./debug";

export function failwith(e:any, code:number=1): never {
    Log(`E`, false, e);
    process.exit(code);
}