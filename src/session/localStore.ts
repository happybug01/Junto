/** Store du mode multijoueur local (Bluetooth / Wi-Fi Direct) : transport réel, peers, chat. */
import { create } from "zustand";
import { BluetoothTransport, WifiDirectTransport, requestRadioPermissions } from "../transport/radio";
import { TransportState, Envelope, ChatMessage, REACTIONS } from "../transport/types";
import { makeEnvelope } from "../transport/types";

interface LocalState {
  kind: "bluetooth" | "wifidirect" | null;
  transport: BluetoothTransport | WifiDirectTransport | null;
  state: TransportState;
  detail: string;
  peers: { name: string; address: string }[];
  messages: ChatMessage[];
  lastError: string;
  selfId: string;
  selfName: string;
  connect(kind: "bluetooth" | "wifidirect", self: { id: string; name: string }): Promise<void>;
  host(): Promise<void>;
  discover(): Promise<void>;
  connectTo(address: string): Promise<void>;
  sendChat(text: string): void;
  sendReaction(r: string): void;
  reset(): Promise<void>;
}

export const useLocal = create<LocalState>((set, get) => ({
  kind: null,
  transport: null,
  state: "idle",
  detail: "",
  peers: [],
  messages: [],
  lastError: "",
  selfId: "",
  selfName: "",

  connect: async (kind, self) => {
    await get().reset();
    const missing = await requestRadioPermissions(kind);
    if (missing.length) {
      set({ lastError: `Permissions refusées : ${missing.join(", ")}` });
      return;
    }
    const transport = kind === "bluetooth" ? new BluetoothTransport() : new WifiDirectTransport();
    set({ kind, transport, selfId: self.id, selfName: self.name, lastError: "" });
    await transport.connect({
      onStateChange: (state, detail) => set({ state, detail: detail ?? "" }),
      onMessage: (env: Envelope) => {
        if (env.type === "chat") {
          const m = env.payload["message"] as ChatMessage;
          if (m) set({ messages: [...get().messages.slice(-99), m] });
        }
      },
      onChat: (m) => set({ messages: [...get().messages.slice(-99), m] }),
      onError: (message) => set({ lastError: message }),
      onPeers: (peers) => set({ peers }),
    });
    // handshake : annonce sa présence
    const t = get().transport!;
    await t.send(makeEnvelope(self.id, "hello", { name: self.name }, 1));
  },

  host: async () => {
    const t = get().transport;
    if (!t) return;
    set({ state: "discovering", detail: "Hôte : serveur ouvert, en attente de joueurs…" });
    await t.getNative().start?.();
  },

  discover: async () => {
    const t = get().transport;
    if (!t) return;
    set({ detail: "Recherche d'appareils…" });
    try {
      const peers = await t.discover();
      set({ peers, detail: `${peers.length} appareil(s) trouvé(s)` });
    } catch (e) {
      set({ lastError: String(e) });
    }
  },

  connectTo: async (address) => {
    const t = get().transport;
    if (!t) return;
    try {
      await t.connectTo(address);
    } catch (e) {
      set({ lastError: String(e) });
    }
  },

  sendChat: (text) => {
    const { transport, selfId, messages } = get();
    if (!transport) return;
    const msg: ChatMessage = {
      id: `${selfId}-${Date.now()}`,
      playerId: selfId,
      kind: "text",
      text: text.slice(0, 280),
      ts: Date.now(),
      delivered: false,
    };
    void transport.send(makeEnvelope(selfId, "chat", { message: msg }, messages.length + 2));
    set({ messages: [...messages.slice(-99), { ...msg, delivered: true }] });
  },

  sendReaction: (r) => {
    const { transport, selfId, messages } = get();
    if (!transport || !REACTIONS.includes(r as never)) return;
    const msg: ChatMessage = { id: `${selfId}-${Date.now()}`, playerId: selfId, kind: "reaction", reaction: r, ts: Date.now(), delivered: false };
    void transport.send(makeEnvelope(selfId, "chat", { message: msg }, messages.length + 2));
    set({ messages: [...messages.slice(-99), { ...msg, delivered: true }] });
  },

  reset: async () => {
    const t = get().transport;
    if (t) await t.disconnect().catch(() => {});
    set({ kind: null, transport: null, state: "idle", detail: "", peers: [], messages: [], lastError: "" });
  },
}));
