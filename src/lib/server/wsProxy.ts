import { Http2SecureServer, Http2Server } from "http2";
import { Server } from "../config2/halogenConfig";
import { WebSocketServer } from 'ws';
import { SiteConfig } from "../config2/siteConfig";
import { hostnameMap } from "./core";
import { join, normalize, relative, sep } from "path";
import proxy from 'http2-proxy'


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

            if(!req.headers[":authority"] || !hostnameMap[req.headers[':authority']]) {
                ws.close();
            } else {
                let site:SiteConfig = hostnameMap[req.headers[':authority']];
                let fwds:string[] = Object.keys(site.forwards);
                let doingFwd:boolean = false;

                for(let i = 0; i < fwds.length; i++) {
                    if(normalize(req.url).startsWith(normalize(fwds[i])) && !doingFwd) {
                        //forward match found
                        //url is registered to have a forward.
                        doingFwd = true;
                        let fwdUrl = new URL(site.forwards[fwds[i]]);
    
                        //modify url header relative to api path
                        req.url = join(sep, relative(fwds[i], req.url));
    
                        //apply the proxy
                        // proxy.web(request.req, request.res, ({
                        //     "hostname": fwdUrl.hostname,
                        //     "port": parseInt(fwdUrl.port)
                        // }))
                        proxy.ws(req, socket, head, {
                            hostname: fwdUrl.hostname,
                            port:parseInt(fwdUrl.port)
                        })

                        req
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