/** Store global de la session en ligne (création/rejointure de salon). */
import { create } from "zustand";
import { OnlineSession } from "./onlineSession";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { RoomInfo, TransportState, ChatMessage, Envelope } from "../transport/types";

interface OnlineState {
  session: OnlineSession | null;
  state: TransportState;
  stateDetail: string;
  room: RoomInfo | null;
  chats: ChatMessage[];
  lastError: string;
  serverUrl: string;
  setServerUrl(url: string): void;
  connect(self: { id: string; name: string; avatar: string }): Promise<void>;
  createRoom(): Promise<string | null>;
  joinRoom(code: string): Promise<void>;
  reset(): Promise<void>;
}

export const useOnline = create<OnlineState>((set, get) => ({
  session: null,
  state: "idle",
  stateDetail: "",
  room: null,
  chats: [],
  lastError: "",

  serverUrl: "",
  setServerUrl: (url: string) => {
    set({ serverUrl: url });
    void AsyncStorage.setItem("junto.serverUrl", url);
  },
  connect: async (self) => {
    const prev = get().session;
    if (prev) await prev.disconnect();
    const url = (await AsyncStorage.getItem("junto.serverUrl")) || "ws://localhost:8787";
    const session = new OnlineSession({ ...self, role: "human", connected: true }, url);
    set({ session });
    await session.connect({
      onState: (s, d) => set({ state: s, stateDetail: d ?? "" }),
      onRoom: (room) => set({ room }),
      onChat: (m) => set({ chats: [...get().chats.slice(-99), m] }),
      onEnvelope: (e: Envelope) => {
        if (e.type === "welcome") {
          const code = String(e.payload["roomCode"] ?? "");
          if (code) set({ room: { code, hostId: String(e.payload["playerId"] ?? ""), players: [] } });
        }
      },
      onError: (message) => set({ lastError: message }),
    });
  },

  createRoom: async () => {
    const s = get().session;
    if (!s) return null;
    const p = s.createRoom();
    // createRoom résout via le welcome ; on retourne une promesse du code
    return p;
  },

  joinRoom: async (code) => {
    const s = get().session;
    if (!s) throw new Error("Non connecté");
    await s.joinRoom(code);
  },

  reset: async () => {
    const s = get().session;
    if (s) await s.disconnect();
    set({ session: null, state: "idle", room: null, chats: [], lastError: "" });
  },
}));
