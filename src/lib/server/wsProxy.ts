import { Http2SecureServer, Http2Server } from "http2";
import { Server } from "../config2/halogenConfig";
import { MessageEvent, WebSocket, WebSocketServer } from 'ws';
import { SiteConfig } from "../config2/siteConfig";
import { hostnameMap } from "./core";
import { join, normalize, relative, sep } from "path";
import { Server as HttpServer } from "http";


export function WsProxy(HttpServer:Http2SecureServer | HttpServer, Server:Server): void {
    const wss = new WebSocketServer({
        noServer:true
    })

    /**
     * Handle http1.1 (upgrade) to ws
     */
    HttpServer.on('upgrade', (req, socket, head): void => {
        console.log("upgrade");
        wss.handleUpgrade(req, socket, head, (ws): void => {
            wss.emit("connection", ws, req);

            if(!req.headers["host"] || !hostnameMap[req.headers["host"]]) {
                console.log("dont forward ws", req.headers["host"], hostnameMap[req.headers["host"]]);
                console.log(req.headers);
                ws.close();
            } else {
                console.log("try forward");
                console.log(req.headers);
                let site:SiteConfig = hostnameMap[req.headers["host"]];
                let fwds:string[] = Object.keys(site.forwards_ws);
                let doingFwd:boolean = false;

                for(let i = 0; i < fwds.length; i++) {
                    console.log(`${normalize(req.url)} starts ${normalize(fwds[i])}: ${normalize(req.url).startsWith(normalize(fwds[i]))}`);
                    if((normalize(req.url).startsWith(normalize(fwds[i])) || fwds[i] == '*') && !doingFwd) {
                        //forward match found
                        //url is registered to have a forward.
                        doingFwd = true;
                        let fwdUrl = new URL(site.forwards_ws[fwds[i]]);
    
                        //modify url header relative to api path
                        req.url = join(sep, relative(fwds[i], req.url));

                        console.log("forward ws");
                        console.log(`fwd to: ${site.forwards_ws[fwds[i]]}`);

                        let messageBacklog:MessageEvent[] = [] as MessageEvent[];

                        let proxy = new WebSocket(site.forwards_ws[fwds[i]]);
                        proxy.onopen = function() {
                            console.log("proxy connected");
                            /**
                             * forward
                             */

                            //flush message backlog to proxy
                            for(let ii = 0; ii < messageBacklog.length; ii++) {
                                proxy.send(messageBacklog[ii].data);
                            }

                            ws.onmessage = function(message) {
                                console.log(`to proxy: ${message.data}`);
                                proxy.send(message.data);
                            }

                            proxy.onmessage = function(message) {
                                console.log(`to client: ${message.data}`);
                                ws.send(message.data);
                            }

                            //handle websocket closing
                            ws.onclose = function() {
                                proxy.close();
                            }
                            proxy.onclose = function() {
                                ws.close();
                            }

                            //handle errors
                            ws.onerror = function(event) {
                                proxy.close(1);
                            }
                            proxy.onerror = function(e) {
                                ws.close(1);
                            }
                        }

                        /**
                         * Proxy socket can take time to connect, which causes error if message is sent immidiately
                         * ws onmessage is redefined when proxy is connected. Before that event, messages go here.
                         * Store in message backlog till proxy is connected
                         */
                        ws.onmessage = function(message) {
                            messageBacklog.push(message);
                        }
                    }
                }
            }
        })
    })

    /**
     * Handle websocket functionality
     */
    wss.on('connection', (ws): void => {
        // if(ws.)
    })
}

//https://github.com/websockets/ws/issues/1458