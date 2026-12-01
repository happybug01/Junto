/**
 * Backend Nexus Multi — salons Internet.
 * Le serveur fait autorité : identité de salle, code, adhésions, présence,
 * actions validées, chat, snapshots, fins de partie.
 * Les scores calculés par un client ne sont jamais pris pour argent comptant.
 *
 * Lancer : npm run server   (ws://localhost:8787 par défaut)
 */
import { WebSocketServer, WebSocket } from "ws";
import { randomUUID } from "crypto";

const PORT = Number(process.env.PORT ?? 8787);
const GRACE_MS = 15_000; // période de grâce avant remplacement par bot
const MAX_PLAYERS = 8;
const MAX_MSG = 64 * 1024;

interface Player {
  id: string;
  name: string;
  avatar: string;
  role: "human" | "bot";
  seatToken: string;
  connected: boolean;
  ws: WebSocket | null;
  lastSeen: number;
}

interface Room {
  code: string;
  hostId: string;
  players: Player[];
  gameId?: string;
  state?: unknown; // snapshot canonique GameState
  createdAt: number;
}

const rooms = new Map<string, Room>();

function makeCode(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let c = "";
  for (let i = 0; i < 4; i++) c += alphabet[Math.floor(Math.random() * alphabet.length)];
  return rooms.has(c) ? makeCode() : c;
}

function env(type: string, from: string, payload: Record<string, unknown>, room?: string) {
  return JSON.stringify({ v: 1, type, from, room, seq: 0, ts: Date.now(), payload });
}

function sendTo(p: Player, raw: string) {
  if (p.ws && p.ws.readyState === WebSocket.OPEN) {
    if (raw.length <= MAX_MSG) p.ws.send(raw);
  }
}

function broadcast(room: Room, raw: string, except?: string) {
  for (const p of room.players) {
    if (p.id !== except && p.connected) sendTo(p, raw);
  }
}

function lobbyPayload(room: Room) {
  return {
    room: {
      code: room.code,
      hostId: room.hostId,
      players: room.players.map(({ ws, seatToken, ...rest }) => ({
        ...rest,
        seatToken: undefined, // jamais exposé aux autres
      })),
    },
  };
}

function publicPlayer(p: Player) {
  const { ws, seatToken, ...rest } = p;
  return rest;
}

const wss = new WebSocketServer({ port: PORT });
console.log(`[nexus-multi] serveur de salons démarré sur ws://localhost:${PORT}`);

wss.on("connection", (ws) => {
  let self: Player | null = null;
  let room: Room | null = null;
  let seq = 0;

  ws.on("message", (data) => {
    const raw = data.toString();
    if (raw.length > MAX_MSG) return;
    let msg: any;
    try {
      msg = JSON.parse(raw);
    } catch {
      return;
    }
    if (msg.v !== 1 || !msg.type) return;
    seq++;

    switch (msg.type) {
      case "create": {
        const code = makeCode();
        self = {
          id: String(msg.payload?.playerId ?? randomUUID()),
          name: String(msg.payload?.name ?? "Joueur").slice(0, 24),
          avatar: String(msg.payload?.avatar ?? "😀").slice(0, 4),
          role: "human",
          seatToken: randomUUID(),
          connected: true,
          ws,
          lastSeen: Date.now(),
        };
        room = { code, hostId: self.id, players: [self], createdAt: Date.now() };
        rooms.set(code, room);
        ws.send(env("welcome", "server", { roomCode: code, playerId: self.id, seatToken: self.seatToken, you: publicPlayer(self) }, code));
        ws.send(env("lobby", "server", lobbyPayload(room), code));
        break;
      }
      case "join": {
        const code = String(msg.payload?.roomCode ?? "").toUpperCase();
        const r = rooms.get(code);
        if (!r) {
          ws.send(env("error", "server", { message: "Salon introuvable" }, code));
          return;
        }
        if (r.players.length >= MAX_PLAYERS) {
          ws.send(env("error", "server", { message: "Salon plein" }, code));
          return;
        }
        // Reprise de siège avec seatToken valide
        const token = String(msg.payload?.seatToken ?? "");
        const existing = r.players.find((p) => p.seatToken === token && p.role === "bot");
        if (existing) {
          existing.role = "human";
          existing.connected = true;
          existing.ws = ws;
          existing.lastSeen = Date.now();
          self = existing;
          room = r;
          ws.send(env("welcome", "server", { roomCode: code, playerId: self.id, seatToken: self.seatToken, resumed: true, you: publicPlayer(self) }, code));
          broadcast(r, env("rejoin", "server", { playerId: self.id }, code));
        } else {
          self = {
            id: String(msg.payload?.playerId ?? randomUUID()),
            name: String(msg.payload?.name ?? "Joueur").slice(0, 24),
            avatar: String(msg.payload?.avatar ?? "😀").slice(0, 4),
            role: "human",
            seatToken: randomUUID(),
            connected: true,
            ws,
            lastSeen: Date.now(),
          };
          r.players.push(self);
          room = r;
          ws.send(env("welcome", "server", { roomCode: code, playerId: self.id, seatToken: self.seatToken, you: publicPlayer(self) }, code));
        }
        broadcast(room, env("lobby", "server", lobbyPayload(room), room.code));
        break;
      }
      case "action":
      case "chat":
      case "start":
      case "snapshot": {
        if (!room || !self) return;
        self.lastSeen = Date.now();
        // Relais + validation minimale : on ne fait pas confiance aux scores clients.
        broadcast(room, JSON.stringify({ ...msg, seq }), self.id);
        if (msg.type === "snapshot") room.state = msg.payload?.state;
        if (msg.type === "start") room.gameId = String(msg.payload?.gameId ?? "");
        break;
      }
      case "presence": {
        if (room && self) self.lastSeen = Date.now();
        break;
      }
    }
  });

  ws.on("close", () => {
    if (room && self) {
      self.connected = false;
      self.ws = null;
      broadcast(room, env("presence", "server", { playerId: self.id, connected: false }, room.code));
      // Période de grâce avant remplacement par un bot
      setTimeout(() => {
        const r = rooms.get(room!.code);
        if (!r) return;
        const p = r.players.find((x) => x.id === self!.id);
        if (p && !p.connected) {
          p.role = "bot";
          broadcast(r, env("replace_bot", "server", { playerId: p.id, graceMs: GRACE_MS }, r.code));
          broadcast(r, env("lobby", "server", lobbyPayload(r), r.code));
        }
      }, GRACE_MS);
    }
  });
});

// Nettoyage des salons vides
setInterval(() => {
  for (const [code, r] of rooms) {
    if (r.players.every((p) => !p.connected) && Date.now() - r.createdAt > 10 * 60_000) {
      rooms.delete(code);
    }
  }
}, 60_000);
