/**
 * Transport Internet : WebSocket vers le backend de salons Nexus Multi.
 * Le serveur fait autorité sur l'état canonique des parties.
 */
import {
  Envelope,
  Transport,
  TransportEvents,
  TransportKind,
  TransportState,
  makeEnvelope,
  parseEnvelope,
  serialize,
} from "./types";

export class InternetTransport implements Transport {
  readonly kind: TransportKind = "internet";
  state: TransportState = "idle";
  private ws: WebSocket | null = null;
  private events?: TransportEvents;
  private seq = 0;
  private url: string;

  constructor(url: string) {
    this.url = url;
  }

  private setState(s: TransportState, detail?: string): void {
    this.state = s;
    this.events?.onStateChange(s, detail);
  }

  async connect(events: TransportEvents): Promise<void> {
    this.events = events;
    this.setState("connecting");
    return new Promise((resolve, reject) => {
      try {
        this.ws = new WebSocket(this.url);
      } catch (e) {
        this.setState("error", String(e));
        reject(e);
        return;
      }
      this.ws.onopen = () => {
        this.setState("connected");
        resolve();
      };
      this.ws.onerror = () => {
        this.setState("error", "Erreur de connexion au serveur");
        reject(new Error("WS error"));
      };
      this.ws.onclose = () => {
        this.setState("idle");
      };
      this.ws.onmessage = (ev) => {
        try {
          const env = parseEnvelope(String(ev.data));
          this.events?.onMessage(env);
          if (env.type === "chat") this.events?.onChat(env.payload["message"] as never);
        } catch (e) {
          this.events?.onError(`Message invalide ignoré: ${String(e)}`);
        }
      };
    });
  }

  async send(env: Omit<Envelope, "v" | "seq" | "ts">): Promise<void> {
    if (!this.ws || this.ws.readyState !== 1) throw new Error("Transport Internet non connecté");
    const full = makeEnvelope(env.from, env.type, env.payload, ++this.seq, env.room);
    this.ws.send(serialize(full));
  }

  async disconnect(): Promise<void> {
    this.ws?.close();
    this.ws = null;
    this.setState("idle");
  }
}
