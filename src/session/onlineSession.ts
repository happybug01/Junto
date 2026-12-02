/**
 * Session salon Internet : orchestre le vrai transport WebSocket vers le
 * backend (server/), la création/rejointure par code, le lobby, le chat
 * et le relais d'actions de partie. L'UI s'y abonne, elle ne touche
 * jamais au WebSocket directement.
 */
import { InternetTransport } from "../transport/internet";
import { Lobby } from "../transport/lobby";
import {
  ChatMessage,
  Envelope,
  RoomInfo,
  TransportState,
  makeEnvelope,
} from "../transport/types";
import type { Player } from "../game-engine/types";
import { loadSeatToken } from "../storage";

export interface OnlineSessionEvents {
  onState(state: TransportState, detail?: string): void;
  onRoom(room: RoomInfo | undefined): void;
  onChat(msg: ChatMessage): void;
  onEnvelope(env: Envelope): void;
  onError(message: string): void;
}

const DEFAULT_URL =
  (typeof process !== "undefined" && process.env?.EXPO_PUBLIC_SERVER_URL) ||
  "ws://localhost:8787";

export class OnlineSession {
  readonly transport: InternetTransport;

  readonly lobby: Lobby;
  private events?: OnlineSessionEvents;
  private seq = 0;

  constructor(private self: Player, serverUrl?: string) {
    this.lobby = new Lobby(self.id);
    this.transport = new InternetTransport(serverUrl ?? DEFAULT_URL);
  }

  get state(): TransportState {
    return this.transport.state;
  }

  async connect(events: OnlineSessionEvents): Promise<void> {
    this.events = events;
    this.lobby.onMessage((e) => {
      events.onEnvelope(e);
      if (e.type === "lobby") events.onRoom(e.payload["room"] as RoomInfo);
    });
    this.lobby.onChat(events.onChat);
    await this.transport.connect({
      onStateChange: (s, d) => events.onState(s, d),
      onMessage: (e) => this.lobby.handle(e),
      onChat: events.onChat,
      onError: events.onError,
    });
  }

  private send(type: Envelope["type"], payload: Record<string, unknown>, room?: string): void {
    const env = makeEnvelope(this.self.id, type, payload, ++this.seq, room ?? this.lobby.room?.code);
    void this.transport.send(env).catch((e) => this.events?.onError(String(e)));
  }

  async createRoom(): Promise<string> {
    this.send("create", { playerId: this.self.id, name: this.self.name, avatar: this.self.avatar });
    // Le code arrive dans le welcome ; on le récupère via onEnvelope côté UI.
    return new Promise((resolve) => {
      const handler = (e: Envelope) => {
        if (e.type === "welcome") {
          const code = String(e.payload["roomCode"] ?? "");
          this.events?.onEnvelope; // no-op
          resolve(code);
        }
      };
      this.lobby.onMessage(handler);
    });
  }

  async joinRoom(code: string): Promise<void> {
    const seatToken = await loadSeatToken(code);
    this.send("join", {
      roomCode: code.toUpperCase(),
      playerId: this.self.id,
      name: this.self.name,
      avatar: this.self.avatar,
      seatToken: seatToken ?? undefined,
    });
  }

  startGame(gameId: string): void {
    this.send("start", { gameId });
  }

  sendAction(action: unknown): void {
    this.send("action", { action });
  }

  sendSnapshot(stateJson: string): void {
    this.send("snapshot", { state: stateJson });
  }

  sendChat(text: string): void {
    const msg: ChatMessage = {
      id: `${this.self.id}-${++this.seq}-${Date.now()}`,
      playerId: this.self.id,
      kind: "text",
      text: text.slice(0, 280),
      ts: Date.now(),
      delivered: false, // vrai accusé de réception requis
    };
    this.send("chat", { message: msg });
  }

  sendReaction(reaction: string): void {
    const msg: ChatMessage = {
      id: `${this.self.id}-${++this.seq}-${Date.now()}`,
      playerId: this.self.id,
      kind: "reaction",
      reaction,
      ts: Date.now(),
      delivered: false,
    };
    this.send("chat", { message: msg });
  }

  heartbeat(): void {
    this.send("presence", {});
  }

  async disconnect(): Promise<void> {
    await this.transport.disconnect();
    this.lobby.reset();
  }
}
