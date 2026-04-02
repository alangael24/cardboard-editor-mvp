import { createServer } from "http"
import { WebSocketServer } from "ws"
import { setupWSConnection } from "y-websocket/bin/utils.js"

const port = Number.parseInt(process.env.WS_PORT ?? "3001", 10)

const server = createServer()
const wss = new WebSocketServer({ server })

wss.on("connection", (conn, req) => {
  setupWSConnection(conn, req)
})

server.listen(port, "0.0.0.0", () => {
  console.log(`[yjs] listening on ws://localhost:${port}`)
})
