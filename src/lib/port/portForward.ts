import { exec, spawn } from "child_process";
import { Log } from "../util/debug";


type protocols = "TCP" | "UDP";
export function ForwardPort(protocol:protocols[], sourceport:number, destport:number): void {
    Log(`I`, true, `Forwarding ${protocol.toString()} from port ${sourceport} to ${destport}`);
    for(let i = 0; i < protocol.length; i++) {
        let thisProtocol:protocols = protocol[i];
        exec(`socat ${thisProtocol}-LISTEN:${sourceport},fork ${thisProtocol}:127.0.0.1:${destport}`).on('error', function(err) {
            throw `Socat encountered error\n${err}`;
        });
    }
}