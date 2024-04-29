import { Request } from "./Request";


export interface Next {(request:Request): void};
export interface Run {(request:Request, next?:Next): void};

export type halogenModuleOpts = {
    isSource: boolean;
    isSync: boolean;
}

export class HalogenModule {
    runner: Run;
    next: Run | undefined;
    isSource: boolean;
    isSync: boolean;

    constructor(runfunct:Run, opts:halogenModuleOpts, nextfunc?:Run) {
        this.runner = runfunct;
        this.next = nextfunc;
        this.isSource = opts.isSource;
        this.isSync = opts.isSync;

        //bind run to this to ensure context
        this.run = this.run.bind(this);
    }

    public setNext(module:HalogenModule): void {
        this.next = module.run;
    }

    public run(req:Request): void {
        this.runner(req, this.next)
    }
}