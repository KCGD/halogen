import { execSync } from "child_process";
import { existsSync, statSync, unlinkSync } from "fs";
import * as net from "net";
import { Log } from "../util/debug";

//types
export type IpcEvents = "error" | "disconnect" | "data";

class IPC {
    private server?: net.Server;
    private client?: net.Socket;
    private path?: string;
    private clients?: net.Socket[] = [];

    constructor() {};

    create(path:string): void {
        //remove socket if it exists
        if(existsSync(path)) {
            if(!statSync(path).isDirectory()) {
                unlinkSync(path);
            } else {
                throw `Refusing to unlink directory at: ${path}`;
            }
        }

        //create the server
        this.path = path;
        this.server = net.createServer((socket) => {
            //store reference to client socket
            this.clients?.push(socket);

            //handle incoming data (inactive due to .on bind)
            socket.on('data', function(data): void {

            })

            //socket disconnect
            socket.on('end', function(): void {

            })
        })

        //create listener path
        this.server?.listen(path);
        Log(`I`, true, `IPC server listening at "${path}"`);

        //handle socket creation errors
        this.server.on('error', function(e): void {
            throw e;
        })
    }

    //bind (as client)
    bind(path:string): void {
        //create client connection
        this.client = net.createConnection({path}, function() {

        })

        //client on data (handled in .on)
        this.client.on('data', function(data): void {

        })

        //client closure
        this.client.on('end', function() {

        })

        //client error
        this.client.on('error', function(e) {
            throw e;
        })
    }

    //sending functionality
    write(message:any): void {
        if(this.client) {
            //client write
            this.client?.write(message);
        } else if (this.clients){
            //server write (to all clients)
            for(let i = 0; i < this.clients.length; i++) {
                this.clients[i].write(message);
            }
        }
    }

    //event binding functionality
    on(event:IpcEvents, listener: (...args:any[]) => void): void {
        //server functionality
        if(this.server && !this.client) {
            this.server.on('connection', function(socket): void {
                socket.on(event, listener);
            })
        //client functionality
        } else if (this.client) {
            this.client.on(event, listener);
        }
    }
}

export default IPC;