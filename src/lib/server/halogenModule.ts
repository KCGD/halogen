import { Log } from "../util/debug";
import { Request } from "./Request";


export interface Next {(request:Request): void};
export interface Run {(request:Request, next?:Next): void};

export type halogenModuleOpts = {
    isSource: boolean;
    isSync: boolean;
    name: string;
}

export class HalogenModule {
    runner: Run;
    next: Run | undefined;
    isSource: boolean;
    isSync: boolean;
    name: string;

    constructor(runfunct:Run, opts:halogenModuleOpts, nextfunc?:Run) {
        this.runner = runfunct;
        this.next = nextfunc;
        this.isSource = opts.isSource;
        this.isSync = opts.isSync;
        this.name = opts.name;

        //bind run to this to ensure context
        this.run = this.run.bind(this);
    }

    public setNext(module:HalogenModule): void {
        this.next = module.run;
    }

    public run(req:Request): void {
        try {

        } catch (e) {
            Log(`I`, false, `Error occured in module: ${this.name}: ${e}`);
        }
        this.runner(req, this.next)
    }
}