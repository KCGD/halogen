import * as net from "net";
import { Log } from "../util/debug";
import { existsSync, statSync, unlinkSync } from "fs";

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
        //missing ondata and onend
        this.path = path;
        this.server = net.createServer((socket) => {
            //store reference to client socket
            this.clients?.push(socket);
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
    //missing ondata, onclose
    bind(path:string): void {
        //create client connection
        this.client = net.createConnection({path}, function() {

        })

        //client error
        this.client.on('error', function(e) {
            throw e;
        })
    }

    //sending functionality
    //RESUME HERE: implement waitForUncorked
    async write(message:any): Promise<void> {
        if(this.client) {
            //client write
            this.client?.write(message + "\n");
            this.client?.write
        } else if (this.clients){
            //server write (to all clients)
            for(let i = 0; i < this.clients.length; i++) {
                this.clients[i].write(message + "\n");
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

    //method to prevent message merging when writing to socket
    //slightly inefficient. not terrible but try to optimize
    private waitForUncorked(client:net.Socket) {
        return new Promise<void>((resolve) => {
            const interval = setInterval(() => {
                if (client.writableCorked === 0) {
                    clearInterval(interval);
                    resolve();
                }
            }, 10); // Check every 10 milliseconds
        });
    }
}

export default IPC;