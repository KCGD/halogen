import { Request } from "./Request";


export interface Next {(request:Request): void};
export interface Run {(request:Request, next:Next): void};

export type halogenModuleOpts = {
    isSource: boolean;
    isSync: boolean;
}

export class HalogenModule {
    Run: Run;
    Callback: Run | undefined;
    isSource: boolean;
    isSync: boolean;

    constructor(runfunct:Run, callbackfunct:Run | undefined, opts:halogenModuleOpts) {
        this.Run = runfunct;
        this.Callback = callbackfunct;
        this.isSource = opts.isSource;
        this.isSync = opts.isSync;
    }

    //RESUME HERE: make run that calls run and passes in callback as run
    // public run:Run = function(request:Request, end:End): void {
    //     this.Run
    // }
}