import { Log } from "./debug";

export function failwith(e: any, code: number = 1): never {
	Log(`E`, false, e);
	process.exit(code);
}

export function isRelative(path?: string): boolean {
	if (!path) {
		return false;
	}

	return !path.startsWith("/");
}
