/**
 * Transports radio (Bluetooth RFCOMM et Wi-Fi Direct) via les modules natifs
 * Android localisés dans ./modules. L'UI passe par ces adaptateurs qui
 * normalisent les états et exposent la découverte + connexion.
 *
 * IMPORTANT : ne fonctionnent que dans une APK/dev build native — jamais
 * dans Expo Go ni dans l'aperçu web.
 */
import { Platform, PermissionsAndroid } from "react-native";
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

export interface Peer {
  name: string;
  address: string;
  status?: number;
}

function loadNative(name: "bluetooth" | "wifidirect"): any {
  const mod = require("expo-modules-core");
  const m = mod.requireNativeModule(`ExpoJunto${name === "bluetooth" ? "Bluetooth" : "WifiDirect"}`);
  if (!m) throw new Error(`Module natif ${name} indisponible : build native requise (APK)`);
  return m;
}

/** Permissions runtime à demander selon la version d'Android. */
export async function requestRadioPermissions(kind: "bluetooth" | "wifidirect"): Promise<string[]> {
  const missing: string[] = [];
  const isBt = kind === "bluetooth";
  const wanted: any[] =
    Number(Platform.Version) >= 31
      ? isBt
        ? [PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN, PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT, PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION]
        : [PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION, "android.permission.NEARBY_WIFI_DEVICES" as any]
      : [PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION, PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION];
  for (const p of wanted) {
    const res = await PermissionsAndroid.request(p, {
      title: "Permission requise",
      message: `Junto a besoin de cette permission pour le mode ${isBt ? "Bluetooth" : "Wi-Fi Direct"}.`,
      buttonPositive: "Autoriser",
      buttonNegative: "Refuser",
    });
    if (res !== PermissionsAndroid.RESULTS.GRANTED) missing.push(p);
  }
  return missing;
}

abstract class NativeRadioTransport implements Transport {
  abstract readonly kind: TransportKind;
  state: TransportState = "idle";
  protected events?: TransportEvents;
  private seq = 0;
  private subs: Array<{ remove: () => void }> = [];
  private native: any;

  protected setState(s: TransportState, detail?: string): void {
    this.state = s;
    this.events?.onStateChange(s, detail);
  }

  getNative(): any {
    if (!this.native) this.native = loadNative(this.kind === "bluetooth" ? "bluetooth" : "wifidirect");
    return this.native;
  }

  async connect(events: TransportEvents): Promise<void> {
    this.events = events;
    const native = this.getNative();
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
      native.addListener("onError", (e: { message: string }) => this.events?.onError(e.message)),
      native.addListener("onPeers", (e: { peers: Peer[] }) => this.events?.onPeers?.(e.peers))
    );
    this.setState("discovering");
    await native.start();
  }

  async discover(): Promise<Peer[]> {
    const native = this.getNative();
    this.setState("discovering", "Recherche d'appareils…");
    return (await native.discover?.()) ?? (await native.peers?.()) ?? [];
  }

  async connectTo(address: string): Promise<void> {
    this.setState("connecting", `Connexion à ${address}…`);
    await this.getNative().connect(address);
  }

  async send(env: Omit<Envelope, "v" | "seq" | "ts">): Promise<void> {
    const full = makeEnvelope(env.from, env.type, env.payload, ++this.seq, env.room);
    await this.getNative().send(serialize(full));
  }

  async disconnect(): Promise<void> {
    for (const s of this.subs) s.remove();
    this.subs = [];
    try {
      await this.getNative().stop();
    } catch {}
    this.setState("idle");
  }
}

export class BluetoothTransport extends NativeRadioTransport {
  readonly kind: TransportKind = "bluetooth";
}

export class WifiDirectTransport extends NativeRadioTransport {
  readonly kind: TransportKind = "wifidirect";
}
