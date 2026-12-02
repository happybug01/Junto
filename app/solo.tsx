import React, { useMemo, useState } from "react";
import { View, Text, Pressable, StyleSheet, ScrollView } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useTheme } from "../src/theme";
import { useProfile } from "../src/profile/store";
import { CATALOG, getGame } from "../src/games/catalog";
import { botLevel } from "../src/game-engine/botLevels";

export default function SoloSetup() {
  const router = useRouter();
  const { palette } = useTheme();
  const { gameId, difficulty: diffParam } = useLocalSearchParams<{ gameId?: string; difficulty?: string }>();
  const profile = useProfile((s) => s.profile);
  const [selected, setSelected] = useState(gameId ?? CATALOG[0].id);
  const [difficulty, setDifficulty] = useState(() => {
    const n = parseInt(diffParam ?? "5", 10);
    return Number.isFinite(n) ? Math.max(1, Math.min(10, n)) : 5;
  });
  const lvl = botLevel(difficulty);
  const [bots, setBots] = useState(1);

  const game = useMemo(() => getGame(selected), [selected]);

  return (
    <ScrollView style={[styles.container, { backgroundColor: palette.bg }]} contentContainerStyle={{ padding: 20 }}>
      <Text style={[styles.h, { color: palette.text }]}>Choisis un jeu</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, marginTop: 8 }}>
        {CATALOG.map((g) => (
          <Pressable
            key={g.id}
            onPress={() => setSelected(g.id)}
            style={[
              styles.chip,
              { backgroundColor: selected === g.id ? palette.primary : palette.surface, borderColor: palette.border },
            ]}
          >
            <Text style={{ color: selected === g.id ? palette.primaryText : palette.text, fontSize: 13 }}>{g.name}</Text>
          </Pressable>
        ))}
      </ScrollView>

      <Text style={[styles.h, { color: palette.text, marginTop: 24 }]}>
        Niveau des bots : {difficulty}/10 — {lvl.tag} {lvl.name}
      </Text>
      <View style={styles.row}>
        {Array.from({ length: 10 }, (_, i) => i + 1).map((d) => (
          <Pressable
            key={d}
            onPress={() => setDifficulty(d)}
            style={[
              styles.diffCell,
              { backgroundColor: d <= difficulty ? palette.accent : palette.surface, borderColor: palette.border },
            ]}
          >
            <Text style={{ color: d <= difficulty ? "#14121F" : palette.text, fontWeight: "700", fontSize: 12 }}>{d}</Text>
          </Pressable>
        ))}
      </View>

      <Text style={[styles.h, { color: palette.text, marginTop: 24 }]}>Nombre de bots : {bots}</Text>
      <View style={styles.row}>
        {[1, 2, 3].slice(0, Math.max(1, game.maxPlayers - 1)).map((n) => (
          <Pressable
            key={n}
            onPress={() => setBots(n)}
            style={[
              styles.chip,
              { backgroundColor: bots === n ? palette.primary : palette.surface, borderColor: palette.border },
            ]}
          >
            <Text style={{ color: bots === n ? palette.primaryText : palette.text }}>{n} bot{n > 1 ? "s" : ""}</Text>
          </Pressable>
        ))}
      </View>

      <Pressable
        style={[styles.btn, { backgroundColor: palette.primary, marginTop: 32 }]}
        onPress={() =>
          router.push({
            pathname: "/play",
            params: { gameId: game.id, difficulty: String(difficulty), bots: String(bots), mode: "solo", name: profile?.name ?? "Joueur", avatar: profile?.avatar ?? "😀", pid: profile?.id ?? "local" },
          })
        }
      >
        <Text style={[styles.btnText, { color: palette.primaryText }]}>Lancer la partie — {game.name}</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  h: { fontSize: 17, fontWeight: "700" },
  chip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, marginRight: 8, borderWidth: 1 },
  row: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 10 },
  diffCell: {
    width: 34,
    height: 34,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  btn: { borderRadius: 14, paddingVertical: 16, alignItems: "center" },
  btnText: { fontWeight: "700", fontSize: 16 },
});
