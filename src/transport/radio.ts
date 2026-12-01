/**
 * Transports radio (Bluetooth RFCOMM et Wi-Fi Direct) via les modules natifs
 * Android localisés dans ./modules. L'UI ne doit jamais appeler le natif
 * directement : elle passe par ces adaptateurs qui normalisent les états.
 *
 * IMPORTANT : ces transports ne fonctionnent que dans une APK/dev build
 * contenant les modules natifs — jamais dans Expo Go ni dans le web.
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

/** Accès paresseux aux modules natifs (évite un crash hors Android natif). */
function loadNative(name: "bluetooth" | "wifidirect"): any {
  // expo-modules-core : requireNativeModule résout le module natif compilé.
  // En dehors d'une build native, ceci lève une erreur explicite.
  const mod = require("expo-modules-core");
  const m = mod.requireNativeModule(`ExpoNexus${name === "bluetooth" ? "Bluetooth" : "WifiDirect"}`);
  if (!m) throw new Error(`Module natif ${name} indisponible : build native requise (APK/dev build)`);
  return m;
}

abstract class NativeRadioTransport implements Transport {
  abstract readonly kind: TransportKind;
  state: TransportState = "idle";
  protected events?: TransportEvents;
  private seq = 0;
  private subs: Array<() => void> = [];

  protected setState(s: TransportState, detail?: string): void {
    this.state = s;
    this.events?.onStateChange(s, detail);
  }

  async connect(events: TransportEvents): Promise<void> {
    this.events = events;
    const native = loadNative(this.kind === "bluetooth" ? "bluetooth" : "wifidirect");
    this.setState("discovering");
    this.subs.push(
      native.addListener("onState", (e: { state: TransportState; detail?: string }) => this.setState(e.state, e.detail)),
      native.addListener("onMessage", (e: { raw: string }) => {
        try {
          const env = parseEnvelope(e.raw);
          this.events?.onMessage(env);
          if (env.type === "chat") this.events?.onChat(env.payload["message"] as never);
        } catch (err) {
          this.events?.onError(`Trame radio invalide ignorée: ${String(err)}`);
        }
      }),
      native.addListener("onError", (e: { message: string }) => this.events?.onError(e.message))
    );
    await native.start();
    this.setState("connected");
  }

  async send(env: Omit<Envelope, "v" | "seq" | "ts">): Promise<void> {
    const native = loadNative(this.kind === "bluetooth" ? "bluetooth" : "wifidirect");
    const full = makeEnvelope(env.from, env.type, env.payload, ++this.seq, env.room);
    await native.send(serialize(full));
  }

  async disconnect(): Promise<void> {
    const native = loadNative(this.kind === "bluetooth" ? "bluetooth" : "wifidirect");
    for (const unsub of this.subs) unsub();
    this.subs = [];
    await native.stop();
    this.setState("idle");
  }
}

export class BluetoothTransport extends NativeRadioTransport {
  readonly kind: TransportKind = "bluetooth";
}

export class WifiDirectTransport extends NativeRadioTransport {
  readonly kind: TransportKind = "wifidirect";
}
