import IPC from "../ipc/forkedIpc";
import { logOpts } from "../util/debug";

//********************************* */
//      This module contains
//      presets for the log options
//      in worker processes
//********************************* */

export function ServerLog(ipc: IPC, path: string, rootpath: string): logOpts {
	return {
		forward: function (m: any) {
			ipc.write(m);
		},
		silent: false,
		file: rootpath !== "none" ? applyLogPathTransforms(path, rootpath) : undefined
	};
}

export function AccessLog(ipc: IPC, path: string, rootpath: string): logOpts {
	return {
		forward: function (m: any) {
			ipc.write(m);
		},
		silent: true,
		file: rootpath !== "none" ? applyLogPathTransforms(path, rootpath) : undefined
	};
}

function applyLogPathTransforms(path: string, root: string): string {
	// $root
	return path.replace("$root", root);
}
