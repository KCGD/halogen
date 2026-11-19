import { Log } from "../util/debug";
import { HALOGEN_USER, HALOGEN_USER_CGI, rom } from "../../main";
import { dirname, join } from "path";
import { Server } from "../config2/halogenConfig";
import { accessSync, constants, copyFileSync, existsSync, mkdirSync } from "fs";
import { Async } from "../async/async";
import { RequestRoot } from "../util/suCommand";
import { set_path_perms } from "../util/common";

//test rwx permissions, returns string array
type perm = "r" | "w" | "x";

/**
 * GetPerms - gets permissions of a file
 * @param path a file path
 * @returns list of permissions on the file as an array of type perm | perm[];
 */
export function GetPerms(path: string): perm[] {
	let perms: perm[] = [];
	try {
		accessSync(path, constants.R_OK);
		perms.push("r");
	} catch (e) {}
	try {
		accessSync(path, constants.W_OK);
		perms.push("w");
	} catch (e) {}
	try {
		accessSync(path, constants.X_OK);
		perms.push("x");
	} catch (e) {}
	return perms;
}

/**
 * Contains - see if one array is contained in another array
 * @param array an array to search
 * @param subarray an array to search with
 * @returns a boolean
 */
export function Contains(array: any[], subarray: any[]): boolean {
	return subarray.every((element) => {
		return array.includes(element);
	});
}

/**
 * FindClosestParent
 * @param path file path
 * @returns file path (as string) representing the nearest existing directory in the hierarchy
 */
export function FindClosestParent(path: string): string {
	if (existsSync(path)) {
		return path;
	} else {
		return FindClosestParent(dirname(path));
	}
}

/**
 * WebrootSetup sets up the files / structures required for a server instance given the server's config object (from main config)
 * @param server
 * @returns a boolean indicating success / failure
 */
export function WebrootSetup(server: Server, callback: Function): void {
	if (Contains(GetPerms(FindClosestParent(server.root)), ["r", "w"])) {
		//create directories
		Log(`I`, false, `Creating server in "${server.root}"`);
		mkdirSync(server.root, { recursive: true });
		mkdirSync(join(server.root, "ssl"));
		mkdirSync(join(server.root, "log"));
		mkdirSync(join(server.root, "www"));

		// set permissions of webroot
		try {
			set_path_perms(HALOGEN_USER, server.root, "rwX", true);
			set_path_perms(HALOGEN_USER_CGI, server.root, "r-x", true);
		} catch (e) {
			Log(`W`, false, `Failed to set permission to webroot. This will cause issues soon.`);
			console.error(e);
		}

		//setup sync for the async copyFile events
		let sync = new Async();

		//setup dummy ssl
		sync.add(
			rom.copyFile(
				"src/assets/dummyssl/dummy-cert.crt",
				join(server.root, "ssl", "dummy-cert.crt"),
				() => {
					sync.resolve();
				}
			)
		);
		sync.add(
			rom.copyFile(
				"src/assets/dummyssl/dummy-key.key",
				join(server.root, "ssl", "dummy-key.key"),
				() => {
					sync.resolve();
				}
			)
		);
		sync.add(
			rom.copyFile(
				"src/assets/dummyssl/dummy-ca.pem",
				join(server.root, "ssl", "dummy-ca.pem"),
				() => {
					sync.resolve();
				}
			)
		);

		sync.setCallback(function () {
			//create default site
			SiteSetup(server, "default", (res: boolean) => {
				callback(res);
			});
		});
	} else {
		Log(`I`, false, `This action requires elevated permissions`);
		try {
			RequestRoot();
			process.exit(0);
		} catch (e) {
			Log(`E`, false, `Could not create server in "${server.root}" (Permission denied)`);
			callback(false);
		}
	}
}

export function SiteSetup(server: Server, name: string, callback: Function): void {
	if (Contains(GetPerms(FindClosestParent(server.root)), ["r", "w"])) {
		let sync = new Async();

		//default site
		const site_path = join(server.root, "www", name);
		mkdirSync(site_path);
		mkdirSync(join(site_path, "root"));
		mkdirSync(join(site_path, "root", "shared"));

		//setup default site
		try {
			rom.copyFileSync(
				"src/assets/defaults/www/default.conf",
				join(site_path, "site.conf")
			);
			rom.copyDirectorySync(
				"src/assets/defaults/www/root/",
				join(site_path, "root")
			);
		} catch (e) {
			callback(false);
		}

		// set permissions of webroot
		try {
			set_path_perms(HALOGEN_USER, 		join(site_path), "rwX", true);
			set_path_perms(HALOGEN_USER_CGI, 	join(site_path), "r-x", true);
		} catch (e) {
			Log(`W`, false, `Failed to set permission to webroot. This will cause issues soon.`);
			console.error(e);
		}

		callback(true);
	} else {
		Log(`I`, false, `This action requires elevated permissions`);
		try {
			RequestRoot();
			process.exit(0);
		} catch (e) {
			Log(`E`, false, `Could not create site in "${server.root}" (Permission denied)`);
			callback(false);
		}
	}
}
