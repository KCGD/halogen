import { Http2SecureServer, Http2Server } from "http2";
import { Server } from "../config2/halogenConfig";
import { WebSocketServer } from 'ws';


export function WsProxy(HttpServer:Http2SecureServer | Http2Server, Server:Server): void {
    // const SOCKET_SERVER = new WebSocketServer({
    //     'server':
    // })
}

//https://github.com/websockets/ws/issues/1458