import React, { useState } from "react";
import { View, Text, Pressable, StyleSheet, ScrollView } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useTheme } from "../../src/theme";
import { getGame } from "../../src/games/catalog";
import { CATEGORY_LABELS } from "../../src/games/catalog";
import { BOT_LEVELS, botLevel } from "../../src/game-engine/botLevels";

export default function GameDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { palette } = useTheme();
  const game = getGame(id!);
  const [difficulty, setDifficulty] = useState(5);
  const lvl = botLevel(difficulty);

  return (
    <ScrollView style={[styles.container, { backgroundColor: palette.bg }]} contentContainerStyle={{ padding: 20 }}>
      <Text style={[styles.title, { color: palette.text }]}>{game.name}</Text>
      <Text style={[styles.badge, { backgroundColor: palette.surfaceAlt, color: palette.textMuted }]}>
        {CATEGORY_LABELS[game.category]}
      </Text>
      <Text style={[styles.desc, { color: palette.textMuted }]}>{game.description}</Text>

      <View style={[styles.info, { backgroundColor: palette.surface, borderColor: palette.border }]}>
        <Text style={[styles.infoText, { color: palette.text }]}>👥 {game.minPlayers} à {game.maxPlayers} joueurs</Text>
        <Text style={[styles.infoText, { color: palette.text }]}>🔁 {game.defaultRounds} manches</Text>
        <Text style={[styles.infoText, { color: palette.text }]}>⏱️ {game.roundDurationSec}s par manche</Text>
      </View>

      <Text style={[styles.h, { color: palette.text, marginTop: 24 }]}>
        🤖 Niveau des bots : {difficulty}/10 — {lvl.tag} {lvl.name}
      </Text>
      <View style={styles.row}>
        {BOT_LEVELS.map((l) => (
          <Pressable
            key={l.level}
            onPress={() => setDifficulty(l.level)}
            style={[
              styles.diffCell,
              { backgroundColor: l.level <= difficulty ? palette.accent : palette.surface, borderColor: palette.border },
            ]}
          >
            <Text style={{ color: l.level <= difficulty ? "#14121F" : palette.text, fontWeight: "700", fontSize: 12 }}>
              {l.level}
            </Text>
          </Pressable>
        ))}
      </View>
      <Pressable
        style={[styles.btn, { backgroundColor: palette.primary }]}
        onPress={() =>
          game.category === ("arcade" as never)
            ? router.push(`/arcade/${game.id}?difficulty=${difficulty}`)
            : router.push({ pathname: "/solo", params: { gameId: game.id, difficulty: String(difficulty) } })
        }
      >
        <Text style={[styles.btnText, { color: palette.primaryText }]}>
          {game.category === ("arcade" as never) ? "Jouer maintenant (arcade temps réel)" : "Jouer en solo contre des bots"}
        </Text>
      </Pressable>
      <Pressable
        style={[styles.btn, styles.btnAlt, { borderColor: palette.primary }]}
        onPress={() => router.push("/online")}
      >
        <Text style={[styles.btnText, { color: palette.primary }]}>Créer un salon en ligne</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  h: { fontSize: 17, fontWeight: "700" },
  row: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 10 },
  diffCell: {
    width: 34,
    height: 34,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  title: { fontSize: 28, fontWeight: "800" },
  badge: {
    alignSelf: "flex-start",
    fontSize: 12,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    marginTop: 8,
    overflow: "hidden",
  },
  desc: { fontSize: 15, marginTop: 14, lineHeight: 22 },
  info: {
    marginTop: 20,
    borderRadius: 14,
    borderWidth: 1,
    padding: 16,
    gap: 8,
  },
  infoText: { fontSize: 14 },
  btn: { marginTop: 24, borderRadius: 14, paddingVertical: 16, alignItems: "center" },
  btnAlt: { borderWidth: 2, backgroundColor: "transparent", marginTop: 12 },
  btnText: { fontWeight: "700", fontSize: 16 },
});
