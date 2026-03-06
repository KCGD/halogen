import { rom } from "../../main";
import * as rl from "readline";
import { Log } from "../util/debug";

export async function sdk_init(path:string, auto?:boolean): Promise<any> {
    if(! rom.readFileSync("src/assets/sdk/package.json")) {
        throw `SDK files not included in internal filesystem.`;
    }

    async function _deploy() {
        try {
            rom.copyDirectorySync("src/assets/sdk/", path);
        } catch (e) {
            throw `Failed to drop module files: ${e}`;
        }

        return;
    }

    if(!auto) {
        return await new Promise((resolve, reject) => {
            const inter = rl.createInterface({
                input: process.stdin,
                output: process.stdout
            });
    
            inter.question(`[?] Initialize a module in "${path}"? [y/n]: `, async (ans) => {
                if(ans.toLocaleLowerCase().trim() === 'y') {
                    resolve(await _deploy());
                } else {
                    Log(`I`, false, `SDK Module initialization aborted.`);
                    resolve(null);
                }
            });
        })
    } else {
        return await _deploy();
    }
}