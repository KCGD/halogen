import { ChildProcessWithoutNullStreams, exec, execSync, spawn, spawnSync } from "child_process";
import { isSea } from "node:sea";


export function suCommand(executable: string, args: string[]): void {
    let escapedArgs = args.map(arg => {return `\\"${arg}\\"`});
    let command = `su -c "${executable} ${escapedArgs.join(" ")}"`;
    execSync(command, {'stdio':'inherit'});
}

/**
 * Uses su to re-run process as root
 * when running unpacked, first two process args make self-execution
 * when running packed (sea.isSea), only first arg is needed.
 */
export function RequestRoot(): void {
    let command = isSea()? `"${process.argv[0]}"` : `"${process.argv[0]}" "${process.argv[1]}"`;
    suCommand(command, process.argv.slice(2))
}