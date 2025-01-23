import { execSync } from "child_process";

export function make_shell(_cwd?:string, _shell?:string): void {
    let cwd = (_cwd)? _cwd : process.cwd();
    let shell = (_shell)? _shell : process.env["SHELL"];

    if(!shell) {
        throw `No shell binary found`;
    }

    if(!cwd) {
        throw `Could not find current working directory`;
    }

    execSync(shell, {"cwd": cwd, "stdio" :"inherit"});
}