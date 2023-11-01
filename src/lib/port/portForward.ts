import { exec, spawn } from "child_process";


type protocols = "TCP" | "UDP";
/**
 * Forwards requests from one port to another port
 * @param protocol a list of protocols to forward (TCP, UDP or both)
 * @param sourceport the port to forward from (eg: forwarding 80 to 8080 would mean 80 is the source port)
 * @param destport the port to forward requests to
 */
export function ForwardPort(protocol:protocols[], sourceport:number, destport:number): void {
    for(let i = 0; i < protocol.length; i++) {
        let thisProtocol:protocols = protocol[i];
        exec(`socat ${thisProtocol}-LISTEN:${sourceport},fork ${thisProtocol}:127.0.0.1:${destport}`).on('error', function(err) {
            throw `Socat encountered error\n${err}`;
        });
    }
}