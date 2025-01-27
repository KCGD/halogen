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
        wss.handleUpgrade(req, socket, head, (ws): void => {
            wss.emit("connection", ws, req);

            if(!req.headers["host"] || !hostnameMap[req.headers["host"]]) {
                ws.close();
            } else {
                let site:SiteConfig = hostnameMap[req.headers["host"]];
                let fwds:string[] = Object.keys(site.forwards_ws);
                let doingFwd:boolean = false;

                for(let i = 0; i < fwds.length; i++) {
                    if((normalize(req.url).startsWith(normalize(fwds[i])) || fwds[i] == '*') && !doingFwd) {
                        //forward match found
                        //url is registered to have a forward.
                        doingFwd = true;
                        let fwdUrl = new URL(site.forwards_ws[fwds[i]]);
    
                        //modify url header relative to api path
                        req.url = join(sep, relative(fwds[i], req.url));

                        /**
                         * generate forward headers
                         * //by="[::ffff:127.0.0.1]:17443";for="[::ffff:127.0.0.1]:51576";proto=[http/https];host=[host]
                         */
                        let fwd_header = `by="[::ffff:127.0.0.1]:${Server.workerport}";for="[${fwdUrl.hostname}]:${fwdUrl.port}";proto=${(Server.ssl === "true")? "https" : "http"};host=${req.headers.host}`

                        let messageBacklog:MessageEvent[] = [] as MessageEvent[];

                        let proxy = new WebSocket(site.forwards_ws[fwds[i]], {
                            "headers": {
                                "forwarded": fwd_header
                            }
                        });
                        proxy.onopen = function() {
                            /**
                             * forward
                             */

                            //flush message backlog to proxy
                            for(let ii = 0; ii < messageBacklog.length; ii++) {
                                proxy.send(messageBacklog[ii].data);
                            }

                            ws.onmessage = function(message) {
                                proxy.send(message.data);
                            }

                            proxy.onmessage = function(message) {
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