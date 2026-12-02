/**
 * Protocole de messages versionné partagé par tous les transports
 * (Internet, Bluetooth RFCOMM, Wi-Fi Direct, hors ligne).
 */
import type { GameAction, GameState, Player } from "../game-engine/types";

export const PROTOCOL_VERSION = 1;

export type TransportKind = "offline" | "internet" | "bluetooth" | "wifidirect";

export type MessageType =
  | "create" // création d'un salon (renvoie un code)
  | "hello" // handshake : version + profil
  | "welcome" // réponse du serveur/hôte : id de siège + état canonique
  | "join" // demande d'adhésion à un salon
  | "leave"
  | "presence" // heartbeat / annonce de présence
  | "lobby" // état du lobby (liste des joueurs)
  | "start" // lancement d'une partie (gameId)
  | "action" // action de jeu
  | "snapshot" // état canonique complet
  | "state" // delta d'état (événements)
  | "chat" // message de chat / réaction
  | "ack" // accusé de réception
  | "replace_bot" // un joueur a été remplacé par un bot
  | "rejoin" // reprise de siège
  | "ping"
  | "pong"
  | "error";

export interface Envelope {
  v: number;
  type: MessageType;
  from: string; // playerId
  room?: string; // code du salon
  seq: number; // numéro de séquence par émetteur (dédup)
  ts: number;
  payload: Record<string, unknown>;
}

export interface ChatMessage {
  id: string;
  playerId: string;
  kind: "text" | "reaction";
  text?: string;
  reaction?: string;
  ts: number;
  delivered: boolean; // accusé de réception reçu
}

export type TransportState =
  | "idle"
  | "discovering" // recherche de pairs/salon
  | "connecting"
  | "connected" // handshake réussi
  | "in_room" // salon rejoint, partie possible
  | "playing"
  | "reconnecting"
  | "error";

export interface TransportEvents {
  onStateChange(state: TransportState, detail?: string): void;
  onMessage(env: Envelope): void;
  onChat(msg: ChatMessage): void;
  onError(message: string): void;
  onPeers?(peers: { name: string; address: string; status?: number }[]): void;
}

/** Contrat commun à tous les transports. */
export interface Transport {
  readonly kind: TransportKind;
  readonly state: TransportState;
  connect(events: TransportEvents): Promise<void>;
  send(env: Omit<Envelope, "v" | "seq" | "ts">): Promise<void>;
  disconnect(): Promise<void>;
}

/** Fabrique d'envelope avec version/timestamp. */
export function makeEnvelope(
  from: string,
  type: MessageType,
  payload: Record<string, unknown>,
  seq: number,
  room?: string
): Envelope {
  return { v: PROTOCOL_VERSION, type, from, room, seq, ts: Date.now(), payload };
}

export const MAX_MESSAGE_BYTES = 64 * 1024;

export function serialize(env: Envelope): string {
  const s = JSON.stringify(env);
  if (s.length > MAX_MESSAGE_BYTES) throw new Error("Message trop grand");
  return s;
}

export function parseEnvelope(raw: string): Envelope {
  if (raw.length > MAX_MESSAGE_BYTES) throw new Error("Message trop grand");
  const env = JSON.parse(raw) as Envelope;
  if (env.v !== PROTOCOL_VERSION) throw new Error(`Version de protocole incompatible: ${env.v}`);
  if (!env.type || !env.from) throw new Error("Envelope invalide");
  return env;
}

export const REACTIONS = ["😀", "😂", "👍", "💀", "⚡", "🍕"] as const;
export type Reaction = (typeof REACTIONS)[number];

export interface RoomInfo {
  code: string;
  hostId: string;
  players: Player[];
  gameId?: string;
}
