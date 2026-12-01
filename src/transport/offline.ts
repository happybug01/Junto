/**
 * Transport hors ligne : aucun envoi réseau, utilisé pour le mode Solo.
 * Les messages sont simplement bouclés localement.
 */
import { Envelope, Transport, TransportEvents, TransportKind, TransportState, makeEnvelope } from "./types";

export class OfflineTransport implements Transport {
  readonly kind: TransportKind = "offline";
  state: TransportState = "playing";
  private events?: TransportEvents;
  private seq = 0;

  async connect(events: TransportEvents): Promise<void> {
    this.events = events;
    this.state = "playing";
    events.onStateChange("playing", "Mode hors ligne");
  }

  async send(env: Omit<Envelope, "v" | "seq" | "ts">): Promise<void> {
    const full = makeEnvelope(env.from, env.type, env.payload, ++this.seq, env.room);
    // boucle locale : le moteur reçoit directement l'action
    this.events?.onMessage(full);
  }

  async disconnect(): Promise<void> {
    this.state = "idle";
  }
}
