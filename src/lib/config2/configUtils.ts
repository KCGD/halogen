import { execSync } from "child_process";
import { existsSync, mkdirSync, writeFileSync } from "fs";
import { dirname, join } from "path";
import { Config, HALOGEN_USER, ProcessArgs, rom } from "../../main";
import { Contains, FindClosestParent, GetPerms } from "../fsUtil/access";
import { Log } from "../util/debug";
import { RequestRoot } from "../util/suCommand";
import { set_path_perms } from "../util/common";

//check if config file exists
export function ConfigFileExists(): boolean {
	return existsSync(ProcessArgs.config_path);
}

//create configuration path and directory
export function CreateConfig(callback: Function): void {
	Log(`I`, true, `Dropping default configuration in "${ProcessArgs.config_path}"`);

	if (Contains(GetPerms(FindClosestParent(ProcessArgs.config_path)), ["r", "w"])) {
		// create config directory
		const halogen_config_path = dirname(ProcessArgs.config_path);
		mkdirSync(dirname(ProcessArgs.config_path), { recursive: true });

		// give halogen user r/w access
		try {
			set_path_perms(HALOGEN_USER, halogen_config_path, "rwX");
		} catch (e) {
			Log(`W`, false, `Failed to set permissions on config path [${halogen_config_path}]. This may cause issues later.`);
			console.error(e);
		}

		rom.readFile("src/assets/defaults/config/halogen.conf", (err: any, file: Buffer): void => {
			writeFileSync(join(dirname(ProcessArgs.config_path), "halogen.conf"), file);
			callback();
		});
	} else {
		Log(
			`E`,
			false,
			`Cannot create config (Insufficient permissions for "${dirname(ProcessArgs.config_path)}")`
		);
		process.exit(1);
	}
}

/**
 * EditFile opens a file in nano (via stdio)
 * @param path path to the file to edit
 */
export function EditFile(path: string): void {
	// default editor if none specified
	// chill out vim freaks, people are here to configure their server, not their text editor.
	let editor = "nano";

	if (!Config.halogen.defaultEditor) {
		Log(`E`, false, `No default editor found in halogen.conf. Defaulting to nano.`);
	} else {
		editor = Config.halogen.defaultEditor;
	}

	// specified editor
	if (ProcessArgs.specify_editor) {
		editor = ProcessArgs.specify_editor;
	}

	if (Contains(GetPerms(path), ["r", "w"])) {
		execSync(`${editor} "${path}"`, { stdio: "inherit" });
	} else {
		Log(`I`, false, `This action requires elevated permissions`);

		try {
			RequestRoot();
			process.exit(0);
		} catch (e) {
			Log(`E`, false, `Encountered errors when running elevated command`);
			console.log(e);
			process.exit(1);
		}
	}
}
