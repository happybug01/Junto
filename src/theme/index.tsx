/** Thème Nexus Multi : Clair / Sombre / Système, état choisi distinct de la palette appliquée. */
import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import { useColorScheme } from "react-native";
import { Appearance, loadAppearance, saveAppearance } from "../storage";

export interface Palette {
  bg: string;
  surface: string;
  surfaceAlt: string;
  text: string;
  textMuted: string;
  primary: string;
  primaryText: string;
  accent: string;
  danger: string;
  success: string;
  border: string;
}

const LIGHT: Palette = {
  bg: "#F6F5FF",
  surface: "#FFFFFF",
  surfaceAlt: "#EFEDFF",
  text: "#1B1533",
  textMuted: "#6B6690",
  primary: "#6C5CE7",
  primaryText: "#FFFFFF",
  accent: "#00CEC9",
  danger: "#E17055",
  success: "#00B894",
  border: "#E3E0F5",
};

const DARK: Palette = {
  bg: "#14121F",
  surface: "#1F1C30",
  surfaceAlt: "#2A2742",
  text: "#F2F0FF",
  textMuted: "#9B95C2",
  primary: "#8B7CF7",
  primaryText: "#14121F",
  accent: "#00CEC9",
  danger: "#FF7675",
  success: "#55EFC4",
  border: "#322E4D",
};

interface ThemeContextValue {
  /** Préférence choisie par l'utilisateur (persistée). */
  appearance: Appearance;
  /** Palette réellement appliquée (résolution du thème système). */
  palette: Palette;
  resolved: "light" | "dark";
  setAppearance(a: Appearance): void;
}

const ThemeContext = createContext<ThemeContextValue>({
  appearance: "system",
  palette: LIGHT,
  resolved: "light",
  setAppearance: () => {},
});

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const system = useColorScheme();
  const [appearance, setAppearanceState] = useState<Appearance>("system");

  useEffect(() => {
    void loadAppearance().then(setAppearanceState);
  }, []);

  const resolved: "light" | "dark" =
    appearance === "system" ? (system === "dark" ? "dark" : "light") : appearance;

  const value = useMemo<ThemeContextValue>(
    () => ({
      appearance,
      palette: resolved === "dark" ? DARK : LIGHT,
      resolved,
      setAppearance: (a) => {
        setAppearanceState(a);
        void saveAppearance(a);
      },
    }),
    [appearance, resolved]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}
