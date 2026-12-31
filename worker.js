// Snooze Control room server. Serves the game and passes messages between friends who share a five-letter code.
import { DurableObject } from "cloudflare:workers";

const MAX_PLAYERS = 4, MAX_BYTES = 6000;

export class Room extends DurableObject {
  async fetch(request) {
    if (request.headers.get("Upgrade") !== "websocket") return new Response("Expected a WebSocket", { status: 426 });
    const { 0: client, 1: server } = new WebSocketPair();
    const open = this.ctx.getWebSockets().filter(w => w.readyState === WebSocket.OPEN && w.deserializeAttachment()?.id);
    this.ctx.acceptWebSocket(server);
    if (open.length >= MAX_PLAYERS) {
      server.send('sys|{"full":1}');
      server.close(1013, "full");
    } else {
      const id = crypto.randomUUID().slice(0, 8);
      server.serializeAttachment({ id });
      server.send("sys|" + JSON.stringify({ id }));
    }
    return new Response(null, { status: 101, webSocket: client });
  }
  others(ws, text) {
    for (const w of this.ctx.getWebSockets()) {
      if (w === ws || !w.deserializeAttachment()?.id) continue;
      try { w.send(text); } catch {}
    }
  }
  webSocketMessage(ws, msg) {
    const id = ws.deserializeAttachment()?.id;
    if (!id || typeof msg !== "string" || msg.length > MAX_BYTES) return;
    this.others(ws, id + "|" + msg);
  }
  webSocketClose(ws) { this.gone(ws); }
  webSocketError(ws) { this.gone(ws); }
  gone(ws) {
    const id = ws.deserializeAttachment()?.id;
    if (id) this.others(ws, id + '|{"bye":1}');
    try { ws.close(); } catch {}
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const room = url.pathname.match(/^\/room\/([A-Z0-9]{5})$/);
    if (!room) return env.ASSETS.fetch(request);
    // only the game's own pages may open a room
    const origin = request.headers.get("Origin");
    if (origin && new URL(origin).host !== url.host) return new Response("Wrong site", { status: 403 });
    return env.ROOMS.get(env.ROOMS.idFromName(room[1])).fetch(request);
  }
};
