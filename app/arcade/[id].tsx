import React, { useEffect, useMemo, useRef, useState } from "react";
import { View, Text, Pressable, StyleSheet, Dimensions } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useTheme } from "../../src/theme";
import { useProfile } from "../../src/profile/store";
import { getGame } from "../../src/games/catalog";
import { createGame } from "../../src/game-engine/engine";
import { mulberry32, Player } from "../../src/game-engine/types";
import { arcadeInput, arcadeBotInput, ArcadeInput, ArcadeState } from "../../src/games/arcade/logic";
import { botInput2, input2, ArcadeState2 } from "../../src/games/arcade/logic2";
import { botInput3, input3, ArcadeState3 } from "../../src/games/arcade/logic3";
import { arcadeTick } from "../../src/games/arcade";
import { ArcadeView, ARCADE_W, ARCADE_H } from "../../src/games/arcade/render";

const { width: SCREEN_W } = Dimensions.get("window");
const SCALE = Math.min(1, (SCREEN_W - 32) / ARCADE_W);

/** Écran de jeu arcade temps réel : boucle rAF, pad tactile, bots, rendu Skia. */
export default function ArcadeGame() {
  const { id, difficulty } = useLocalSearchParams<{ id: string; difficulty?: string }>();
  const router = useRouter();
  const { palette } = useTheme();
  const profile = useProfile((s) => s.profile);
  const game = getGame(id!);

  const self: Player = useMemo(
    () => ({
      id: profile?.id ?? "local",
      name: profile?.name ?? "Toi",
      avatar: profile?.avatar ?? "😀",
      role: "human",
      connected: true,
    }),
    [profile?.id, profile?.name, profile?.avatar]
  );

  const state = useMemo(() => {
    const bots: Player[] = game.maxPlayers > 1 ? [1].slice(0, game.maxPlayers - 1).map((_, i) => ({
      id: `bot-${i + 1}`,
      name: `Bot ${i + 1}`,
      avatar: "🤖",
      role: "bot" as const,
      connected: true,
      botDifficulty: Math.max(1, Math.min(10, parseInt(difficulty ?? "6", 10) || 6)),
    })) : [];
    return createGame({ game, players: [self, ...bots], seed: (Math.random() * 2147483647) | 0 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, difficulty]);

  const rngRef = useRef(mulberry32((Math.random() * 2147483647) | 0));
  const inputRef = useRef<ArcadeInput>({ dir: "none" });
  const [, setTick] = useState(0);
  const [finished, setFinished] = useState(false);
  const [winners, setWinners] = useState<string[]>([]);
  const lastBotRef = useRef(0);
  const rafRef = useRef<number | null>(null);
  const lastRef = useRef(0);

  useEffect(() => {
    lastRef.current = Date.now();
    const loop = () => {
      const now = Date.now();
      const dt = Math.min(0.05, (now - lastRef.current) / 1000);
      lastRef.current = now;
      if (!finished && state.round) {
        const arcade2 = state.round.data["arcade2"] as ArcadeState2 | undefined;
        const arcade3 = state.round.data["arcade3"] as ArcadeState3 | undefined;
        const arcade = state.round.data["arcade"] as ArcadeState | undefined;
        // input du joueur local
        if (arcade3) input3(arcade3, inputRef.current as ArcadeInput & { cell?: number }, now);
        else if (arcade2) input2(arcade2, inputRef.current as ArcadeInput & { cell?: number }, dt, now);
        else arcadeInput(arcade!, self.id, inputRef.current, dt);
        // bots : une décision toutes les 120 ms
        if (now - lastBotRef.current > 120) {
          lastBotRef.current = now;
          for (const p of state.players) {
            if (p.role === "bot") {
              if (arcade3) input3(arcade3, botInput3(arcade3, rngRef.current, now, p.botDifficulty ?? 5), now);
              else if (arcade2) input2(arcade2, botInput2(arcade2, rngRef.current, now, p.botDifficulty ?? 5), dt, now);
              else arcadeInput(arcade!, p.id, arcadeBotInput(arcade!, p.id, rngRef.current, p.botDifficulty ?? 5), dt);
            }
          }
        }
        const { over, winners } = arcadeTick(state, rngRef.current, dt, now);
        if (over) {
          setWinners(winners);
          setFinished(true);
        }
        setTick((t) => (t + 1) % 1000000); // re-render throttlé par rAF
      }
      rafRef.current = requestAnimationFrame(loop);
    };
    rafRef.current = requestAnimationFrame(loop);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [finished, state]);

  const arcade = (state.round?.data["arcade3"] ?? state.round?.data["arcade2"] ?? state.round?.data["arcade"]) as (ArcadeState | ArcadeState2 | ArcadeState3) | undefined;
  const setDir = (dir: ArcadeInput["dir"]) => () => {
    inputRef.current = { ...inputRef.current, dir };
  };
  const clearDir = () => {
    inputRef.current = { ...inputRef.current, dir: "none" };
  };
  const doAction = () => {
    inputRef.current = { ...inputRef.current, action: "bomb" };
    setTimeout(() => (inputRef.current.action = "none"), 150);
  };

  const scoreText =
    arcade?.kind === "pong"
      ? `${Object.values(arcade.scores)[0] ?? 0} — ${Object.values(arcade.scores)[1] ?? 0}`
      : arcade && "score" in arcade
      ? `Score : ${arcade.score}`
      : arcade?.kind === "snake"
      ? `${state.players.map((p) => `${p.avatar}${arcade.snakes[p.id]?.body.length ?? 0}`).join("  ")}`
      : "";

  return (
    <View style={[styles.container, { backgroundColor: palette.bg }]}>
      <Text style={[styles.title, { color: palette.text }]}>{game.name}</Text>
      <Text style={[styles.sub, { color: palette.textMuted }]}>{scoreText}</Text>

      <View style={{ transform: [{ scale: SCALE }], width: ARCADE_W, height: ARCADE_H }}>
        {arcade && <ArcadeView state={arcade} />}
      </View>

      {finished ? (
        <View style={[styles.overBox, { backgroundColor: palette.surface, borderColor: palette.border }]}>
          <Text style={[styles.overTitle, { color: palette.text }]}>
            {winners.length ? `🏆 ${state.players.find((p) => winners.includes(p.id))?.name ?? "Match nul"} gagne !` : "💥 Partie terminée"}
          </Text>
          <Pressable style={[styles.btn, { backgroundColor: palette.primary }]} onPress={() => router.back()}>
            <Text style={[styles.btnText, { color: palette.primaryText }]}>Retour</Text>
          </Pressable>
        </View>
      ) : arcade?.kind === "simon2d" ? (
        <View style={[styles.pad, { flexDirection: "row", flexWrap: "wrap", width: 260, justifyContent: "center" }]}>
          {[0, 1, 2, 3].map((i) => (
            <Pressable
              key={i}
              onPress={() => {
                inputRef.current = { cell: i } as ArcadeInput;
                setTimeout(() => { inputRef.current = { dir: "none" }; }, 120);
              }}
              style={{ width: 110, height: 110, margin: 6, borderRadius: 16, backgroundColor: ["#FF7675", "#55EFC4", "#FDCB6E", "#74B9FF"][i], opacity: 0.9 }}
            />
          ))}
        </View>
      ) : arcade?.kind === "mines" ? (
        <View style={[styles.pad, { flexDirection: "row", flexWrap: "wrap", width: 260, justifyContent: "center" }]}>
          {Array.from({ length: (arcade as any).cols * (arcade as any).rows }, (_, i) => (
            <Pressable
              key={i}
              onPress={() => {
                inputRef.current = { cell: i } as ArcadeInput;
                setTimeout(() => { inputRef.current = { dir: "none" }; }, 120);
              }}
              style={{ width: 40, height: 40, margin: 2, borderRadius: 6, backgroundColor: palette.surfaceAlt, borderWidth: 1, borderColor: palette.border }}
            />
          ))}
        </View>
      ) : arcade?.kind === "whack" ? (
        <View style={[styles.pad, { flexDirection: "row", flexWrap: "wrap", width: 240, justifyContent: "center" }]}>
          {Array.from({ length: 9 }, (_, i) => (
            <Pressable
              key={i}
              onPress={() => {
                inputRef.current = { cell: i } as ArcadeInput;
                setTimeout(() => { inputRef.current = { dir: "none" }; }, 120);
              }}
              style={{
                width: 72, height: 72, margin: 4, borderRadius: 12,
                backgroundColor: palette.surfaceAlt, borderWidth: 1, borderColor: palette.border,
                alignItems: "center", justifyContent: "center",
              }}
            >
              <Text style={{ fontSize: 24 }}>🔨</Text>
            </Pressable>
          ))}
        </View>
      ) : (
        <View style={styles.pad}>
          <View style={styles.padRow}>
            <PadBtn label="◀" onPress={setDir("left")} onRelease={clearDir} palette={palette} />
            <View style={styles.padCol}>
              <PadBtn label="▲" onPress={setDir("up")} onRelease={clearDir} palette={palette} />
              <PadBtn label="▼" onPress={setDir("down")} onRelease={clearDir} palette={palette} />
            </View>
            <PadBtn label="▶" onPress={setDir("right")} onRelease={clearDir} palette={palette} />
          </View>
          <PadBtn label={arcade && ["shooter","flappy"].includes(arcade.kind) ? "🔥" : "💣"} big onPress={doAction} onRelease={() => {}} palette={palette} />
        </View>
      )}
    </View>
  );
}

function PadBtn({
  label,
  onPress,
  onRelease,
  palette,
  big,
}: {
  label: string;
  onPress: () => void;
  onRelease: () => void;
  palette: any;
  big?: boolean;
}) {
  return (
    <Pressable
      onPressIn={onPress}
      onPressOut={onRelease}
      style={[
        styles.padBtn,
        { backgroundColor: palette.surfaceAlt, borderColor: palette.border, width: big ? 72 : 56, height: big ? 72 : 56 },
      ]}
    >
      <Text style={{ fontSize: big ? 28 : 22 }}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: "center", padding: 16 },
  title: { fontSize: 22, fontWeight: "800", marginTop: 8 },
  sub: { fontSize: 14, marginVertical: 8, minHeight: 20 },
  pad: { marginTop: 18, alignItems: "center", gap: 10 },
  padRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  padCol: { gap: 8 },
  padBtn: { borderRadius: 14, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  overBox: { marginTop: 20, borderWidth: 1, borderRadius: 16, padding: 24, alignItems: "center" },
  overTitle: { fontSize: 20, fontWeight: "800", marginBottom: 12 },
  btn: { borderRadius: 12, paddingVertical: 14, paddingHorizontal: 24, alignItems: "center" },
  btnText: { fontWeight: "700" },
});
