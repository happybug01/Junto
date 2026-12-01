import React from "react";
import { View, Text, StyleSheet, ScrollView } from "react-native";
import Constants from "expo-constants";
import { useTheme } from "../src/theme";
import { UpdatePanel } from "../src/updates/UpdatePanel";

/** Onglet dédié « Mise à jour » : version actuelle + recherche + téléchargement + installation. */
export default function UpdateScreen() {
  const { palette } = useTheme();
  return (
    <ScrollView style={[styles.container, { backgroundColor: palette.bg }]} contentContainerStyle={{ padding: 20 }}>
      <Text style={[styles.h, { color: palette.text }]}>🔄 Mise à jour</Text>
      <Text style={[styles.p, { color: palette.textMuted }]}>
        Junto v{Constants.expoConfig?.version ?? "?"} — recherche la dernière version publiée sur GitHub,
        affiche la vitesse de téléchargement, installe avec un pourcentage réel, puis supprime
        automatiquement l'ancienne APK téléchargée.
      </Text>
      <View style={{ marginTop: 16 }}>
        <UpdatePanel />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  h: { fontSize: 24, fontWeight: "800", marginTop: 8 },
  p: { fontSize: 14, lineHeight: 20, marginTop: 8 },
});
