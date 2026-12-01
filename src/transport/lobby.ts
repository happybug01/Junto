/**
 * Gestionnaire de salon côté client : maintient la liste des joueurs,
 * déduplique les messages (seq), gère la présence et le remplacement par bot.
 * Indépendant du transport concret.
 */
import type { Envelope, ChatMessage, RoomInfo, TransportKind } from "./types";
import type { Player, PlayerId } from "../game-engine/types";

const GRACE_MS = 15_000; // période de grâce Internet avant remplacement par bot
const BOT_ACTION_MIN_GAP_MS = 6_000; // espacement minimal des actions de bot

export class Lobby {
  room?: RoomInfo;
  transportKind: TransportKind = "offline";
  private seenSeq = new Map<string, number>(); // from -> dernier seq vu
  private seenChat = new Set<string>();
  private presenceTimers = new Map<PlayerId, ReturnType<typeof setTimeout>>();
  private chatListeners = new Set<(m: ChatMessage) => void>();
  private messageListeners = new Set<(e: Envelope) => void>();
  lastBotActionAt = 0;

  constructor(public selfId: PlayerId) {}

  onChat(fn: (m: ChatMessage) => void): void {
    this.chatListeners.add(fn);
  }
  onMessage(fn: (e: Envelope) => void): void {
    this.messageListeners.add(fn);
  }

  /** Traite un envelope reçu : dédup par (from, seq), dispatch. */
  handle(env: Envelope): void {
    const last = this.seenSeq.get(env.from) ?? 0;
    if (env.seq <= last) return; // doublon ou obsolète
    this.seenSeq.set(env.from, env.seq);

    switch (env.type) {
      case "lobby":
        this.room = env.payload["room"] as RoomInfo;
        break;
      case "presence":
        this.markPresence(env.from);
        break;
      case "chat": {
        const m = env.payload["message"] as ChatMessage;
        if (m && !this.seenChat.has(m.id)) {
          this.seenChat.add(m.id);
          m.delivered = true;
          for (const fn of this.chatListeners) fn(m);
        }
        break;
      }
      case "replace_bot": {
        const pid = env.payload["playerId"] as PlayerId;
        const p = this.room?.players.find((x) => x.id === pid);
        if (p) {
          p.role = "bot";
          p.connected = false;
        }
        break;
      }
      case "rejoin": {
        const pid = env.payload["playerId"] as PlayerId;
        const p = this.room?.players.find((x) => x.id === pid);
        if (p) {
          p.role = "human";
          p.connected = true;
        }
        break;
      }
    }
    for (const fn of this.messageListeners) fn(env);
  }

  markPresence(pid: PlayerId): void {
    const existing = this.presenceTimers.get(pid);
    if (existing) clearTimeout(existing);
    this.presenceTimers.set(
      pid,
      setTimeout(() => {
        this.presenceTimers.delete(pid);
        this.emitPresenceLost(pid);
      }, GRACE_MS)
    );
  }

  private emitPresenceLost(pid: PlayerId): void {
    const env: Envelope = {
      v: 1,
      type: "replace_bot",
      from: this.selfId,
      seq: (this.seenSeq.get(this.selfId) ?? 0) + 1,
      ts: Date.now(),
      payload: { playerId: pid, reason: "presence_lost" },
    };
    this.handleLocal(env);
  }

  /** Traite un événement local (ex: perte de présence détectée). */
  handleLocal(env: Envelope): void {
    for (const fn of this.messageListeners) fn(env);
  }

  canBotActNow(now = Date.now()): boolean {
    return now - this.lastBotActionAt >= BOT_ACTION_MIN_GAP_MS;
  }

  noteBotAction(now = Date.now()): void {
    this.lastBotActionAt = now;
  }

  reset(): void {
    for (const t of this.presenceTimers.values()) clearTimeout(t);
    this.presenceTimers.clear();
    this.seenSeq.clear();
    this.seenChat.clear();
    this.room = undefined;
  }
}
