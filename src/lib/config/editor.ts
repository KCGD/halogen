import { exec, execSync } from "child_process";


export function EditFile(path:string): void {
    execSync(`nano "${path}"`, {'stdio':"inherit"});
}