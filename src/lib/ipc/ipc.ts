import * as net from "net";
import { Log } from "../util/debug";
import { existsSync, statSync, unlinkSync } from "fs";

//types
export type IpcEvents = "error" | "disconnect" | "data";

class IPC {
    private server?: net.Server;
    private client?: net.Socket;
    private path?: string;
    private free: boolean = true;
    private clients?: net.Socket[] = [];

    constructor() {};

    public create(path:string): void {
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
    public bind(path:string): void {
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
    public async write(message:any): Promise<void> {
        if(this.client) {
            //client write
            await this.writeWhenUncorked(this.client, message);
        } else if (this.clients){
            //server write (to all clients)
            for(let i = 0; i < this.clients.length; i++) {
                //this.clients[i].write(message + "\n");
                await this.writeWhenUncorked(this.clients[i], message);
            }
        }
    }

    //private helper to write when uncorked
    private async writeWhenUncorked(socket:net.Socket, message:any): Promise<void> {
        if (!this.free) {
            await this.waitForUncorked();
        }
        socket.write(message);
        this.free = false;
        socket.on('drain', (): void => {
            this.free = true;
        })
    }

    //event binding functionality
    public on(event:IpcEvents, listener: (...args:any[]) => void): void {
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
    private waitForUncorked() {
        return new Promise<void>((resolve) => {
            const interval = setInterval(() => {
                if (this.free) {
                    clearInterval(interval);
                    resolve();
                }
            }, 10); // Check every 10 milliseconds
        });
    }

    //getters and setters for free
    public setFree(isfree:boolean): void {
        this.free = isfree;
    }
    public getFree(): boolean {
        return this.free;
    }
}

export default IPC;