import { ChildProcessWithoutNullStreams, exec, execSync, spawn, spawnSync } from "child_process";


export function suCommand(command: string, args: string[]): void {
    execSync(`su -c "${command} ${args.join(" ")}"`, {'stdio':'inherit'});
}