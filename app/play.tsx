import React, { useEffect, useMemo, useState } from "react";
import { View, Text, Pressable, StyleSheet, ScrollView, TextInput } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useTheme } from "../src/theme";
import { getGame } from "../src/games/catalog";
import { SoloSession } from "../src/session/soloSession";
import { RoomGameSession } from "../src/session/roomGameSession";
import { GameSessionLike } from "../src/session/types";
import { useOnline } from "../src/session/sessionStore";
import { Player } from "../src/game-engine/types";
import { REACTIONS } from "../src/transport/types";

/**
 * Écran de partie générique : rend la manche courante selon le type
 * d'entrée du jeu (choice, text, sequence, timed, turn, observe...).
 */
export default function Play() {
  const router = useRouter();
  const { palette } = useTheme();
  const params = useLocalSearchParams<{
    gameId: string;
    difficulty: string;
    bots: string;
    mode: string;
    name: string;
    avatar: string;
    pid: string;
  }>();
  const game = getGame(params.gameId);

  const { session: online, room } = useOnline();
  const session = useMemo(() => {
    const self: Player = {
      id: params.pid || "local",
      name: params.name || "Joueur",
      avatar: params.avatar || "😀",
      role: "human",
      connected: true,
    };
    if (params.mode === "room" && online && room && room.players.length > 0) {
      return new RoomGameSession(
        game,
        room.players.map((p) => ({ ...p, role: p.role ?? "human", connected: p.connected ?? true })),
        self.id,
        (type, payload) => {
          if (type === "action") online.sendAction(payload["action"]);
          else online.sendSnapshot(String(payload["state"]));
        }
      );
    }
    return new SoloSession({
      game,
      self,
      botCount: Math.max(0, Math.min(3, parseInt(params.bots ?? "1", 10))),
      difficulty: Math.max(1, Math.min(10, parseInt(params.difficulty ?? "5", 10))),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.gameId, params.mode]);

  const [, setTick] = useState(0);
  const [text, setText] = useState("");
  useEffect(() => session.onChange(() => setTick((t) => t + 1)), [session]);
  useEffect(() => () => session.dispose(), [session]);

  const state = session.state;
  const round = state.round;
  const over = state.status === "finished";

  const send = (type: string, payload: Record<string, unknown>) => session.act(type, payload);

  const renderRound = () => {
    if (!round) return null;
    const d = round.data;
    switch (game.inputType) {
      case "choice": {
        const choices = (d["choices"] as string[]) ?? [];
        const prompt = (d["question"] as string) ?? (d["prompt"] as string) ?? "";
        return (
          <View>
            <Text style={[styles.prompt, { color: palette.text }]}>{prompt}</Text>
            {choices.map((c, i) => (
              <Pressable
                key={i}
                style={[styles.choiceBtn, { backgroundColor: palette.surfaceAlt, borderColor: palette.border }]}
                onPress={() => send("answer", { choice: i })}
              >
                <Text style={[styles.choiceText, { color: palette.text }]}>{c}</Text>
              </Pressable>
            ))}
          </View>
        );
      }
      case "text":
      case "order":
      case "association": {
        const prompt = (d["prompt"] as string) ?? (d["dare"] as string) ?? (d["task"] as string) ?? "Réponds :";
        return (
          <View>
            <Text style={[styles.prompt, { color: palette.text }]}>{prompt}</Text>
            <TextInput
              value={text}
              onChangeText={setText}
              placeholder="Ta réponse..."
              placeholderTextColor={palette.textMuted}
              style={[
                styles.input,
                { backgroundColor: palette.surface, color: palette.text, borderColor: palette.border },
              ]}
            />
            <Pressable
              style={[styles.btn, { backgroundColor: palette.primary }]}
              onPress={() => {
                send("answer", { text });
                setText("");
              }}
            >
              <Text style={[styles.btnText, { color: palette.primaryText }]}>Valider</Text>
            </Pressable>
          </View>
        );
      }
      case "sequence": {
        if (round.phase === "watch") {
          return (
            <View>
              <Text style={[styles.prompt, { color: palette.text }]}>Mémorise la séquence :</Text>
              <Text style={styles.seq}>{((d["sequence"] as string[]) ?? []).join(" ")}</Text>
              <Pressable style={[styles.btn, { backgroundColor: palette.accent }]} onPress={() => send("ready", {})}>
                <Text style={{ fontWeight: "700", color: "#14121F" }}>J'ai mémorisé !</Text>
              </Pressable>
            </View>
          );
        }
        const seq = (d["sequence"] as string[]) ?? [];
        const input = (d["input"] as string[]) ?? [];
        return (
          <View>
            <Text style={[styles.prompt, { color: palette.text }]}>
              Restitue la séquence ({input.length}/{seq.length})
            </Text>
            <View style={styles.seqRow}>
              {[...new Set(seq)].map((s) => (
                <Pressable
                  key={s}
                  style={[styles.symBtn, { backgroundColor: palette.surfaceAlt, borderColor: palette.border }]}
                  onPress={() => send("input", { value: s })}
                >
                  <Text style={{ fontSize: 24 }}>{s}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        );
      }
      case "observe": {
        const grid = (d["grid"] as string[]) ?? [];
        return (
          <View>
            <View style={styles.grid3}>
              {grid.map((c, i) => (
                <View key={i} style={[styles.cell, { backgroundColor: palette.surfaceAlt, borderColor: palette.border }]}>
                  <Text style={{ fontSize: 26 }}>{round.phase === "watch" ? c : "❓"}</Text>
                </View>
              ))}
            </View>
            {round.phase === "watch" ? (
              <Pressable style={[styles.btn, { backgroundColor: palette.accent }]} onPress={() => send("ready", {})}>
                <Text style={{ fontWeight: "700", color: "#14121F" }}>OK</Text>
              </Pressable>
            ) : (
              <View style={{ gap: 8 }}>
                {(d["choices"] as string[] ?? grid.map((_, i) => `Case ${i + 1}`)).map((c, i) => (
                  <Pressable
                    key={i}
                    style={[styles.choiceBtn, { backgroundColor: palette.surfaceAlt, borderColor: palette.border }]}
                    onPress={() => send("answer", { choice: i })}
                  >
                    <Text style={{ color: palette.text }}>{c}</Text>
                  </Pressable>
                ))}
              </View>
            )}
          </View>
        );
      }
      case "timed":
      case "turn": {
        const stimulus =
          (d["shown"] as string) ?? (d["dare"] as string) ?? (d["task"] as string) ?? "";
        return (
          <View>
            <Text style={[styles.prompt, { color: palette.text }]}>{stimulus}</Text>
            <View style={styles.row}>
              <Pressable
                style={[styles.btn, { backgroundColor: palette.success, flex: 1 }]}
                onPress={() => send(game.inputType === "turn" ? "do" : "done", {})}
              >
                <Text style={{ fontWeight: "800", color: "#fff" }}>Réussi !</Text>
              </Pressable>
              <Pressable
                style={[styles.btn, { backgroundColor: palette.danger, flex: 1 }]}
                onPress={() => send("skip", {})}
              >
                <Text style={{ fontWeight: "800", color: "#fff" }}>Passer</Text>
              </Pressable>
            </View>
          </View>
        );
      }
      default:
        return <Text style={{ color: palette.text }}>Manche en cours…</Text>;
    }
  };

  return (
    <ScrollView style={[styles.container, { backgroundColor: palette.bg }]} contentContainerStyle={{ padding: 16 }}>
      <View style={styles.header}>
        <Text style={[styles.title, { color: palette.text }]}>{game.name}</Text>
        <Text style={{ color: palette.textMuted }}>
          Manche {round?.roundNumber ?? "—"} · {state.status === "finished" ? "Terminée" : "En cours"}
        </Text>
      </View>

      <View style={[styles.scores, { backgroundColor: palette.surface, borderColor: palette.border }]}>
        {state.players.map((p) => (
          <View key={p.id} style={styles.scoreChip}>
            <Text>{p.avatar}</Text>
            <Text style={{ color: palette.text, fontSize: 12 }}>
              {p.name} {p.role === "bot" ? "🤖" : ""}
            </Text>
            <Text style={{ color: palette.primary, fontWeight: "800" }}>
              {state.scores.find((s) => s.playerId === p.id)?.points ?? 0}
            </Text>
          </View>
        ))}
      </View>

      {over ? (
        <View style={[styles.overBox, { backgroundColor: palette.surface, borderColor: palette.border }]}>
          <Text style={[styles.overTitle, { color: palette.text }]}>🏆 Partie terminée</Text>
          <Text style={{ color: palette.textMuted, marginTop: 8, textAlign: "center" }}>
            Gagnant :{" "}
            {state.winnerIds
              .map((id) => state.players.find((p) => p.id === id)?.name ?? id)
              .join(", ")}
          </Text>
          <Pressable style={[styles.btn, { backgroundColor: palette.primary, marginTop: 16 }]} onPress={() => router.back()}>
            <Text style={[styles.btnText, { color: palette.primaryText }]}>Retour</Text>
          </Pressable>
        </View>
      ) : (
        <View style={[styles.roundBox, { backgroundColor: palette.surface, borderColor: palette.border }]}>
          {renderRound()}
          {round && round.phase === "over" && (
            <Pressable style={[styles.btn, { backgroundColor: palette.primary, marginTop: 12 }]} onPress={() => session.nextRound()}>
              <Text style={[styles.btnText, { color: palette.primaryText }]}>Manche suivante</Text>
            </Pressable>
          )}
        </View>
      )}

      <View style={styles.reactions}>
        {REACTIONS.map((r) => (
          <Text key={r} style={styles.reaction}>
            {r}
          </Text>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { marginBottom: 12 },
  title: { fontSize: 24, fontWeight: "800" },
  scores: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    borderWidth: 1,
    borderRadius: 14,
    padding: 10,
    marginBottom: 12,
  },
  scoreChip: { flexDirection: "row", alignItems: "center", gap: 6 },
  roundBox: { borderWidth: 1, borderRadius: 16, padding: 16 },
  prompt: { fontSize: 17, fontWeight: "600", marginBottom: 14, lineHeight: 24 },
  choiceBtn: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 14,
    marginBottom: 8,
  },
  choiceText: { fontSize: 15 },
  input: { borderWidth: 1, borderRadius: 12, padding: 14, fontSize: 16, marginBottom: 10 },
  btn: { borderRadius: 12, paddingVertical: 14, alignItems: "center", marginTop: 6 },
  btnText: { fontWeight: "700" },
  seq: { fontSize: 30, letterSpacing: 6, marginVertical: 16 },
  seqRow: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  symBtn: {
    width: 56,
    height: 56,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  grid3: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 12 },
  cell: {
    width: "30%",
    aspectRatio: 1,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  row: { flexDirection: "row", gap: 10 },
  overBox: { borderWidth: 1, borderRadius: 16, padding: 24, alignItems: "center" },
  overTitle: { fontSize: 22, fontWeight: "800" },
  reactions: { flexDirection: "row", justifyContent: "space-around", marginTop: 24, marginBottom: 32 },
  reaction: { fontSize: 26 },
});
