import { Http2SecureServer, Http2Server } from "http2";
import { Server } from "../config2/halogenConfig";
import { WebSocketServer } from 'ws';


export function WsProxy(HttpServer:Http2SecureServer | Http2Server, Server:Server): void {
    const wss = new WebSocketServer({
        noServer:true
    })

    /**
     * Handle http1.1 (upgrade) to ws
     */
    HttpServer.on('upgrade', (req, socket, head): void => {
        wss.handleUpgrade(req, socket, head, (ws): void => {
            wss.emit("connection", ws, req);
        })
    })

    /**
     * Handle websocket functionality
     */
    wss.on('connection', (ws): void => {
        ws.on('message', (message): void => {
            console.log(`WS: Recieved: ${message}`);
            ws.send(`echo ${message}`);
        })
    })
}

//https://github.com/websockets/ws/issues/1458