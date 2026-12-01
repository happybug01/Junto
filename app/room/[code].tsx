import React, { useState } from "react";
import { View, Text, Pressable, StyleSheet, ScrollView, TextInput } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useTheme } from "../../src/theme";
import { useProfile } from "../../src/profile/store";
import { CATALOG } from "../../src/games/catalog";
import { REACTIONS } from "../../src/transport/types";

/** Salon multijoueur : lobby, liste des joueurs, choix du jeu, chat réactions. */
export default function Room() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const router = useRouter();
  const { palette } = useTheme();
  const profile = useProfile((s) => s.profile);
  const [transport, setTransport] = useState("hors ligne (démonstration d'interface)");
  const [chat, setChat] = useState("");

  return (
    <ScrollView style={[styles.container, { backgroundColor: palette.bg }]} contentContainerStyle={{ padding: 16 }}>
      <Text style={[styles.h, { color: palette.text }]}>Salon {code}</Text>
      <Text style={[styles.p, { color: palette.textMuted }]}>
        Hôte vs client, joueurs connectés, bots de remplacement : tout est affiché distinctement.
      </Text>

      <View style={[styles.box, { backgroundColor: palette.surface, borderColor: palette.border }]}>
        <Text style={[styles.label, { color: palette.textMuted }]}>Transport actif</Text>
        <Text style={[styles.value, { color: palette.text }]}>{transport}</Text>
      </View>

      <View style={[styles.box, { backgroundColor: palette.surface, borderColor: palette.border }]}>
        <Text style={[styles.label, { color: palette.textMuted }]}>Joueurs</Text>
        <View style={styles.playerRow}>
          <Text style={{ fontSize: 20 }}>{profile?.avatar ?? "😀"}</Text>
          <Text style={{ color: palette.text, fontWeight: "700" }}>
            {profile?.name ?? "Joueur"} (toi, hôte)
          </Text>
        </View>
      </View>

      <Text style={[styles.h2, { color: palette.text }]}>Choisir un jeu</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, marginTop: 8 }}>
        {CATALOG.slice(0, 12).map((g) => (
          <Pressable
            key={g.id}
            onPress={() =>
              router.push({
                pathname: "/play",
                params: {
                  gameId: g.id,
                  difficulty: "5",
                  bots: "0",
                  mode: "room",
                  name: profile?.name ?? "Joueur",
                  avatar: profile?.avatar ?? "😀",
                  pid: profile?.id ?? "local",
                },
              })
            }
            style={[
              styles.gameChip,
              { backgroundColor: palette.surface, borderColor: palette.border },
            ]}
          >
            <Text style={{ color: palette.text, fontSize: 13 }}>{g.name}</Text>
          </Pressable>
        ))}
      </ScrollView>

      <Text style={[styles.h2, { color: palette.text, marginTop: 18 }]}>Chat rapide</Text>
      <View style={styles.reactions}>
        {REACTIONS.map((r) => (
          <Pressable key={r} style={[styles.reactionBtn, { backgroundColor: palette.surfaceAlt }]}>
            <Text style={{ fontSize: 22 }}>{r}</Text>
          </Pressable>
        ))}
      </View>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <TextInput
          value={chat}
          onChangeText={setChat}
          placeholder="Message…"
          placeholderTextColor={palette.textMuted}
          style={[styles.input, { backgroundColor: palette.surface, color: palette.text, borderColor: palette.border }]}
        />
      </View>
      <Text style={[styles.note, { color: palette.textMuted }]}>
        Les messages ne sont marqués « livrés » qu'après accusé de réception du pair ou du serveur.
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  h: { fontSize: 22, fontWeight: "800" },
  h2: { fontSize: 16, fontWeight: "700", marginTop: 16 },
  p: { fontSize: 13, marginTop: 6, lineHeight: 18 },
  box: { borderWidth: 1, borderRadius: 14, padding: 14, marginTop: 12 },
  label: { fontSize: 11, textTransform: "uppercase", letterSpacing: 1 },
  value: { fontSize: 15, fontWeight: "700", marginTop: 4 },
  playerRow: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 8 },
  gameChip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, marginRight: 8, borderWidth: 1 },
  reactions: { flexDirection: "row", justifyContent: "space-between", marginTop: 10 },
  reactionBtn: { width: 44, height: 44, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  input: { flex: 1, borderWidth: 1, borderRadius: 12, padding: 12, marginTop: 10 },
  note: { fontSize: 11, marginTop: 10, lineHeight: 16 },
});
