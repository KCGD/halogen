import { Log } from "../util/debug";
import { Request } from "./Request";

export interface Next {
	(request: Request): void;
}
export interface Run {
	(request: Request, next?: Next): void;
}

export type halogenModuleOpts = {
	isSource: boolean;
	isSync: boolean;
	name: string;
	version: string;
	request_api_version: number;
};

export class HalogenModule {
	runner: Run;
	next: Run | undefined;
	isSource: boolean;
	isSync: boolean;
	name: string;
	version: string;
	request_api_version: number;

	constructor(runfunct: Run, opts: halogenModuleOpts, nextfunc?: Run) {
		this.runner = runfunct;
		this.next = nextfunc;
		this.isSource = opts.isSource;
		this.isSync = opts.isSync;
		this.name = opts.name;
		this.version = opts.version;
		this.request_api_version = opts.request_api_version;

		//bind run to this to ensure context
		this.run = this.run.bind(this);
	}

	public setNext(module: HalogenModule): void {
		this.next = module.run;
	}

	public run(req: Request): void {
		try {
			this.runner(req, this.next);
		} catch (e) {
			Log(`I`, false, `Error occured in module: ${this.name}: ${e}`);
		}
	}
}
