import React from "react";
import { View, Text, Pressable, StyleSheet, ScrollView } from "react-native";
import { useRouter } from "expo-router";
import { useTheme } from "../src/theme";
import { useProfile } from "../src/profile/store";

const MODES = [
  { route: "/catalog?cat=arcade", icon: "🕹️", title: "Arcade 2D/3D", desc: "Pong, Snake, Bomber, Runner 3D — vrais jeux temps réel." },
  { route: "/solo", icon: "🤖", title: "Solo", desc: "Contre des bots, difficulté 1 à 10, hors ligne." },
  { route: "/online", icon: "🌐", title: "Amis par Internet", desc: "Salon avec code d'invitation, chat et parties en ligne." },
  { route: "/bluetooth", icon: "📶", title: "Bluetooth direct", desc: "Joue à proximité, sans Internet (RFCOMM natif)." },
  { route: "/wifidirect", icon: "📡", title: "Wi-Fi Direct", desc: "Connexion P2P locale entre téléphones proches." },
  { route: "/update", icon: "🔄", title: "Mise à jour", desc: "Voir la version actuelle et installer la dernière version de Junto." },
] as const;

export default function Home() {
  const router = useRouter();
  const { palette } = useTheme();
  const profile = useProfile((s) => s.profile);

  return (
    <ScrollView style={[styles.container, { backgroundColor: palette.bg }]}>
      <View style={styles.hero}>
        <Text style={[styles.logo, { color: palette.primary }]}>Junto</Text>
        <Text style={[styles.tagline, { color: palette.textMuted }]}>
          50 jeux pour jouer entre amis, en ligne ou à proximité.
        </Text>
        {profile && (
          <Pressable onPress={() => router.push("/settings")} style={[styles.profileChip, { backgroundColor: palette.surfaceAlt }]}>
            <Text style={{ fontSize: 22 }}>{profile.avatar}</Text>
            <Text style={[styles.profileName, { color: palette.text }]}>{profile.name}</Text>
            <Text style={[styles.profileLevel, { color: palette.textMuted }]}>Niveau {profile.level}</Text>
          </Pressable>
        )}
      </View>

      <View style={styles.grid}>
        {MODES.map((m) => (
          <Pressable
            key={m.route}
            onPress={() => router.push(m.route as never)}
            style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}
          >
            <Text style={styles.cardIcon}>{m.icon}</Text>
            <Text style={[styles.cardTitle, { color: palette.text }]}>{m.title}</Text>
            <Text style={[styles.cardDesc, { color: palette.textMuted }]}>{m.desc}</Text>
          </Pressable>
        ))}
      </View>

      <Pressable
        onPress={() => router.push("/catalog")}
        style={[styles.catalogBtn, { backgroundColor: palette.primary }]}
      >
        <Text style={[styles.catalogBtnText, { color: palette.primaryText }]}>Voir les 50 jeux</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 20 },
  hero: { alignItems: "center", marginTop: 24, marginBottom: 24 },
  logo: { fontSize: 40, fontWeight: "800" },
  tagline: { fontSize: 15, textAlign: "center", marginTop: 8, maxWidth: 320 },
  profileChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: 18,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 999,
  },
  profileName: { fontWeight: "700" },
  profileLevel: { fontSize: 12 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 12, justifyContent: "center" },
  card: {
    width: "47%",
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    minHeight: 140,
  },
  cardIcon: { fontSize: 30 },
  cardTitle: { fontSize: 16, fontWeight: "700", marginTop: 8 },
  cardDesc: { fontSize: 12, marginTop: 4, lineHeight: 16 },
  catalogBtn: {
    marginTop: 24,
    marginBottom: 40,
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: "center",
  },
  catalogBtnText: { fontWeight: "700", fontSize: 16 },
});
