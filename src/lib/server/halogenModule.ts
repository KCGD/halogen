import { z } from "zod";
import { Server } from "../config2/halogenConfig";
import { Log } from "../util/debug";
import { Request } from "./Request";

export interface Next {
	(request: Request): void;
}
export interface Run {
	(request: Request, next?: Next): void;
}

export interface HalogenModuleOpts {
	run: Run;
	next?: Next;
	isSource: boolean;
	isSync: boolean;
	name: string;
	version: string;
	request_api_version: number;
	init?: (server: Server) => any;
}

export const HalogenModuleSchema = z.object({
	runner: z.function(),
	next: z.optional(z.function()),
	isSource: z.boolean(),
	isSync: z.boolean(),
	name: z.string(),
	version: z.string(),
	request_api_version: z.int(),
	run: z.function(),
	init: z.function().optional()
});

export const HalogenModuleInfoSchema = z.object({
	name: z.string(),
	version: z.string(),
	api_version: z.int()
});

export type ModuleInfo = z.infer<typeof HalogenModuleInfoSchema>;

export class HalogenModule {
	private runner: Run;
	private next: Run | undefined;
	private isSource: boolean;
	private isSync: boolean;
	private name: string;
	private version: string;
	private request_api_version: number;

	constructor(opts: HalogenModuleOpts, server: Server) {
		this.runner = opts.run;
		this.next = opts.next;
		this.isSource = opts.isSource;
		this.isSync = opts.isSync;
		this.name = opts.name;
		this.version = opts.version;
		this.request_api_version = opts.request_api_version;

		//bind run to this to ensure context
		this.run = this.run.bind(this);

		// run init function if defined
		if (opts.init) {
			try {
				opts.init(server);
			} catch (e) {
				throw `Error initializing module "${opts.name}": ${e}`;
			}
		}
	}

	public setNext(module: HalogenModule): void {
		this.next = module.run;
	}

	public info(): ModuleInfo {
		return {
			name: this.name,
			version: this.version,
			api_version: this.request_api_version
		};
	}

	public run(req: Request): void {
		try {
			this.runner(req, this.next);
		} catch (e) {
			Log(`I`, false, `Error occured in module: ${this.name}: ${e}`);
		}
	}
}
