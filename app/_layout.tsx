import React, { useEffect } from "react";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { ThemeProvider, useTheme } from "../src/theme";
import { useProfile } from "../src/profile/store";

function RootStack() {
  const { palette, resolved } = useTheme();
  return (
    <>
      <StatusBar style={resolved === "dark" ? "light" : "dark"} />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: palette.surface },
          headerTintColor: palette.text,
          contentStyle: { backgroundColor: palette.bg },
        }}
      >
        <Stack.Screen name="index" options={{ title: "Nexus Multi", headerShown: false }} />
        <Stack.Screen name="catalog" options={{ title: "Catalogue" }} />
        <Stack.Screen name="game/[id]" options={{ title: "Jeu" }} />
        <Stack.Screen name="solo" options={{ title: "Solo" }} />
        <Stack.Screen name="play" options={{ title: "Partie" }} />
        <Stack.Screen name="online" options={{ title: "Amis par Internet" }} />
        <Stack.Screen name="bluetooth" options={{ title: "Bluetooth direct" }} />
        <Stack.Screen name="wifidirect" options={{ title: "Wi-Fi Direct" }} />
        <Stack.Screen name="room/[code]" options={{ title: "Salon" }} />
        <Stack.Screen name="settings" options={{ title: "Paramètres" }} />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  const hydrate = useProfile((s) => s.hydrate);
  useEffect(() => {
    void hydrate();
  }, [hydrate]);
  return (
    <ThemeProvider>
      <RootStack />
    </ThemeProvider>
  );
}
