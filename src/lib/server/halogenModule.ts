import { Request } from "./Request";


interface End {(request:Request): void};
interface Run {(request:Request, end:End): void};

export type halogenModuleOpts = {
    isSource: boolean;
    isSync: boolean;
}

export class HalogenModule {
    Run: Run;
    Callback: Run | undefined;
    isSource: boolean;
    isSync: boolean;

    constructor(runfunct:Run, callbackfunct:Run | undefined, source:boolean, sync: boolean) {
        this.Run = runfunct;
        this.Callback = callbackfunct;
        this.isSource = source;
        this.isSync = sync;
    }

    //RESUME HERE: make run that calls run and passes in callback as run
}