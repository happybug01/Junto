import React, { useState } from "react";
import { View, Text, Pressable, StyleSheet, ScrollView, FlatList } from "react-native";
import { useRouter, useLocalSearchParams } from "expo-router";
import { useTheme } from "../src/theme";
import { CATALOG, CATEGORY_LABELS, listGames } from "../src/games/catalog";
import { GameCategory } from "../src/game-engine/types";

const CATS: (GameCategory | "all")[] = ["all", "arcade", "social", "quiz", "logic", "words", "memory", "reflex"];

export default function Catalog() {
  const router = useRouter();
  const { palette } = useTheme();
  const params = useLocalSearchParams<{ cat?: string }>();
  const initial = params.cat === "arcade" ? "arcade" : "all";
  const [cat, setCat] = useState<GameCategory | "all">(initial as GameCategory | "all");
  const games = listGames(cat === "all" ? undefined : cat);

  return (
    <View style={[styles.container, { backgroundColor: palette.bg }]}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.cats}>
        {CATS.map((c) => (
          <Pressable
            key={c}
            onPress={() => setCat(c)}
            style={[
              styles.catChip,
              { backgroundColor: cat === c ? palette.primary : palette.surface, borderColor: palette.border },
            ]}
          >
            <Text style={{ color: cat === c ? palette.primaryText : palette.text, fontWeight: "600" }}>
              {c === "all" ? `Tous (${CATALOG.length})` : CATEGORY_LABELS[c]}
            </Text>
          </Pressable>
        ))}
      </ScrollView>
      <FlatList
        data={games}
        keyExtractor={(g) => g.id}
        contentContainerStyle={{ padding: 16, gap: 10 }}
        renderItem={({ item }) => (
          <Pressable
            onPress={() => router.push(`/game/${item.id}`)}
            style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}
          >
            <View style={{ flex: 1 }}>
              <Text style={[styles.cardTitle, { color: palette.text }]}>{item.name}</Text>
              <Text style={[styles.cardDesc, { color: palette.textMuted }]} numberOfLines={2}>
                {item.description}
              </Text>
            </View>
            <Text style={[styles.badge, { backgroundColor: palette.surfaceAlt, color: palette.textMuted }]}>
              {CATEGORY_LABELS[item.category]}
            </Text>
          </Pressable>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  cats: { flexGrow: 0, paddingHorizontal: 12, paddingTop: 12 },
  catChip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, marginRight: 8, borderWidth: 1 },
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
  },
  cardTitle: { fontSize: 16, fontWeight: "700" },
  cardDesc: { fontSize: 12, marginTop: 2 },
  badge: { fontSize: 10, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999, overflow: "hidden" },
});
