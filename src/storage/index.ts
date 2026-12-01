/**
 * Persistance locale : préférences (AsyncStorage) et secrets (SecureStore).
 * Aucun jeton privé n'est jamais écrit en clair dans le code ni logué.
 */
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";

const KEYS = {
  profile: "nexus.profile",
  appearance: "nexus.appearance",
  seatTokens: "nexus.seatTokens",
  resume: "nexus.resume",
} as const;

export type Appearance = "light" | "dark" | "system";

export interface Profile {
  id: string;
  name: string;
  avatar: string; // emoji
  level: number;
  xp: number;
  createdAt: number;
}

export async function loadProfile(): Promise<Profile | null> {
  const raw = await AsyncStorage.getItem(KEYS.profile);
  return raw ? (JSON.parse(raw) as Profile) : null;
}

export async function saveProfile(p: Profile): Promise<void> {
  await AsyncStorage.setItem(KEYS.profile, JSON.stringify(p));
}

export async function loadAppearance(): Promise<Appearance> {
  const v = await AsyncStorage.getItem(KEYS.appearance);
  return v === "light" || v === "dark" || v === "system" ? v : "system";
}

export async function saveAppearance(a: Appearance): Promise<void> {
  await AsyncStorage.setItem(KEYS.appearance, a);
}

/** Jetons de siège stockés de façon sécurisée (jamais logués). */
export async function saveSeatToken(roomCode: string, token: string): Promise<void> {
  await SecureStore.setItemAsync(`seat:${roomCode}`, token, {
    keychainService: "nexus-multi-seats",
  });
}

export async function loadSeatToken(roomCode: string): Promise<string | null> {
  return SecureStore.getItemAsync(`seat:${roomCode}`, { keychainService: "nexus-multi-seats" });
}

export async function saveResumeState(roomCode: string, snapshotJson: string): Promise<void> {
  await AsyncStorage.setItem(`${KEYS.resume}:${roomCode}`, snapshotJson);
}

export async function loadResumeState(roomCode: string): Promise<string | null> {
  return AsyncStorage.getItem(`${KEYS.resume}:${roomCode}`);
}

export async function clearRoom(roomCode: string): Promise<void> {
  await AsyncStorage.removeItem(`${KEYS.resume}:${roomCode}`);
  await SecureStore.deleteItemAsync(`seat:${roomCode}`, { keychainService: "nexus-multi-seats" });
}
