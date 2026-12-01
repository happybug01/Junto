/** Store de profil local (zustand) : identité d'affichage, avatar, niveau. */
import { create } from "zustand";
import { Profile, loadProfile, saveProfile } from "../storage";

interface ProfileState {
  profile: Profile | null;
  hydrated: boolean;
  hydrate(): Promise<void>;
  setProfile(p: Profile): void;
  addXp(n: number): void;
}

const AVATARS = ["😀", "🦊", "🐼", "🦁", "🐸", "🐵", "🦄", "🐙", "🤖", "👽"];

export function randomAvatar(): string {
  return AVATARS[Math.floor(Math.random() * AVATARS.length)];
}

export function newProfile(name: string): Profile {
  return {
    id: `local-${Math.random().toString(36).slice(2, 10)}`,
    name: name.trim() || "Joueur",
    avatar: randomAvatar(),
    level: 1,
    xp: 0,
    createdAt: Date.now(),
  };
}

export const useProfile = create<ProfileState>((set, get) => ({
  profile: null,
  hydrated: false,
  hydrate: async () => {
    const p = await loadProfile();
    set({ profile: p, hydrated: true });
  },
  setProfile: (p) => {
    set({ profile: p });
    void saveProfile(p);
  },
  addXp: (n) => {
    const p = get().profile;
    if (!p) return;
    const xp = p.xp + n;
    const level = Math.floor(xp / 100) + 1;
    const updated = { ...p, xp, level };
    set({ profile: updated });
    void saveProfile(updated);
  },
}));
