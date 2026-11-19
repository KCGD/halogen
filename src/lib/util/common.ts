import { isAbsolute } from "path";
import { Log } from "./debug";
import { spawnSync } from "child_process";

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

const SYSTEM_PATH = "/usr/sbin:/usr/bin:/sbin:/bin";
const NOLOGIN_SHELL = "/usr/sbin/nologin";

function validate_account_name(name: string): void {
    if (!/^[a-z_][a-z0-9_-]{0,31}$/.test(name)) {
        throw new Error(`Invalid Linux account or group name: ${JSON.stringify(name)}`);
    }
}

function run_system_command(
    command: string,
    args: string[],
    acceptedStatuses: readonly number[] = [0],
): number {
    const result = spawnSync(command, args, {
        encoding: "utf8",
        env: { PATH: SYSTEM_PATH, LC_ALL: "C" },
        stdio: ["ignore", "pipe", "pipe"],
    });

    if (result.error) {
        throw result.error;
    }
    if (result.status === null) {
        throw new Error(`${command} terminated by ${result.signal ?? "an unknown signal"}`);
    }
    if (!acceptedStatuses.includes(result.status)) {
        const detail = result.stderr.trim();
        throw new Error(
            `${command} exited with status ${result.status}${detail ? `: ${detail}` : ""}`,
        );
    }

    return result.status;
}

export function user_exists(name: string): boolean {
    validate_account_name(name);
    return run_system_command("getent", ["--", "passwd", name], [0, 2]) === 0;
}

export function create_user(name: string, groups: string[] = []): void {
    validate_account_name(name);
    for (const group of groups) {
        validate_account_name(group);
    }

    const args = ["--system", "--no-create-home", "--user-group", "--shell", NOLOGIN_SHELL];
    if (groups.length > 0) {
        args.push("--groups", [...new Set(groups)].join(","));
    }

    run_system_command("useradd", [...args, "--", name]);
}

export function set_path_perms(
    username: string,
    path: string,
    perms: string,
    recursive = false,
): void {
    validate_account_name(username);

    if (path.length === 0 || path.includes("\0")) {
        throw new Error("A valid filesystem path is required");
    }
    if (!perms || !/^(?:[r-][w-][xX-]|r?w?[xX]?)$/.test(perms)) {
        throw new Error("Expected ACL permissions such as 'rw-', 'r-x', or 'rwX'");
    }

    // Keep a relative filename such as "-" from being treated as stdin.
    const target = isAbsolute(path) ? path : `./${path}`;
    const flags = recursive ? ["-R", "-P"] : [];
    run_system_command("setfacl", [...flags, "-m", `u:${username}:${perms}`, "--", target]);
}

export function set_active_user(name: string): void {
    validate_account_name(name);

	const { initgroups, setgid, setuid, getgroups } = process as typeof process & {
		initgroups?: (user: string, extraGroup: number) => void;
	};
	
	if (typeof initgroups !== "function" || !setgid || !setuid || !getgroups) {
		throw new Error("Changing process credentials is unavailable");
	}

    const result = spawnSync("getent", ["--", "passwd", name], {
        encoding: "utf8",
        env: { PATH: SYSTEM_PATH, LC_ALL: "C" },
        stdio: ["ignore", "pipe", "pipe"],
    });

    if (result.error) {
        throw result.error;
    }
    if (result.status === 2) {
        throw new Error(`Unknown user: ${name}`);
    }
    if (result.status !== 0) {
        throw new Error(`getent failed for ${name}: ${result.stderr.trim()}`);
    }

    const [account, , uidText = "", gidText = ""] = result.stdout.trimEnd().split(":");
    const uid = Number(uidText);
    const gid = Number(gidText);
    if (
        account !== name ||
        !/^\d+$/.test(uidText) ||
        !/^\d+$/.test(gidText) ||
        uid < 1 || uid > 0xfffffffe ||
        gid < 1 || gid > 0xfffffffe
    ) {
        throw new Error(`Expected a non-root UID and primary GID for ${name}`);
    }

    initgroups(name, gid);
    setgid(gid);
    if (getgroups().includes(0)) {
        throw new Error(`Refusing to run as ${name} with membership in group 0`);
    }
    setuid(uid);
}