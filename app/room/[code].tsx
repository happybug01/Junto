import React, { useEffect, useState } from "react";
import { View, Text, Pressable, StyleSheet, ScrollView, TextInput } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useTheme } from "../../src/theme";
import { useProfile } from "../../src/profile/store";
import { useOnline } from "../../src/session/sessionStore";
import { CATALOG } from "../../src/games/catalog";
import { REACTIONS } from "../../src/transport/types";

/** Salon multijoueur réel : lobby reçu du serveur, chat avec accusé de réception. */
export default function Room() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const router = useRouter();
  const { palette } = useTheme();
  const profile = useProfile((s) => s.profile);
  const { session, room, state, chats } = useOnline();
  const [chat, setChat] = useState("");
  const [heartbeat, setHeartbeat] = useState<ReturnType<typeof setInterval> | null>(null);

  // Heartbeat de présence toutes les 5 s
  useEffect(() => {
    const t = setInterval(() => session?.heartbeat(), 5000);
    setHeartbeat(t);
    return () => {
      if (t) clearInterval(t);
    };
  }, [session]);

  const isHost = room?.hostId === profile?.id;

  return (
    <ScrollView style={[styles.container, { backgroundColor: palette.bg }]} contentContainerStyle={{ padding: 16 }}>
      <Text style={[styles.h, { color: palette.text }]}>Salon {code}</Text>
      <Text style={[styles.p, { color: palette.textMuted }]}>
        Transport : Internet (WebSocket) · État : {state}
      </Text>

      <View style={[styles.box, { backgroundColor: palette.surface, borderColor: palette.border }]}>
        <Text style={[styles.label, { color: palette.textMuted }]}>Joueurs ({room?.players.length ?? 1})</Text>
        {(room?.players.length ? room.players : profile ? [{ id: profile.id, name: profile.name, avatar: profile.avatar, role: "human", connected: true }] : []).map((p) => (
          <View key={p.id} style={styles.playerRow}>
            <Text style={{ fontSize: 20 }}>{p.avatar}</Text>
            <Text style={{ color: palette.text, fontWeight: "700" }}>
              {p.name}
              {p.id === room?.hostId ? " 👑" : ""}
              {p.role === "bot" ? " 🤖 (remplace un joueur déconnecté)" : ""}
            </Text>
            {!p.connected && <Text style={{ color: palette.danger, fontSize: 12 }}>hors ligne</Text>}
          </View>
        ))}
      </View>

      {isHost && (
        <>
          <Text style={[styles.h2, { color: palette.text }]}>Lancer un jeu (hôte)</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, marginTop: 8 }}>
            {CATALOG.map((g) => (
              <Pressable
                key={g.id}
                onPress={() => {
                  session?.startGame(g.id);
                  router.push({
                    pathname: "/play",
                    params: {
                      gameId: g.id,
                      mode: "room",
                      name: profile?.name ?? "Joueur",
                      avatar: profile?.avatar ?? "😀",
                      pid: profile?.id ?? "local",
                    },
                  });
                }}
                style={[styles.gameChip, { backgroundColor: palette.surface, borderColor: palette.border }]}
              >
                <Text style={{ color: palette.text, fontSize: 13 }}>{g.name}</Text>
              </Pressable>
            ))}
          </ScrollView>
        </>
      )}

      <Text style={[styles.h2, { color: palette.text, marginTop: 18 }]}>Chat</Text>
      <View style={styles.chatBox}>
        {chats.length === 0 && (
          <Text style={{ color: palette.textMuted, fontSize: 13 }}>Aucun message pour l'instant.</Text>
        )}
        {chats.map((m) => (
          <View key={m.id} style={styles.chatMsg}>
            <Text style={{ color: palette.text, fontSize: 14 }}>
              {m.kind === "reaction" ? m.reaction : m.text}
              <Text style={{ color: palette.textMuted, fontSize: 11 }}> {m.delivered ? "· livré" : "· en attente"}</Text>
            </Text>
          </View>
        ))}
      </View>
      <View style={styles.reactions}>
        {REACTIONS.map((r) => (
          <Pressable
            key={r}
            style={[styles.reactionBtn, { backgroundColor: palette.surfaceAlt }]}
            onPress={() => session?.sendReaction(r)}
          >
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
        <Pressable
          style={[styles.sendBtn, { backgroundColor: palette.primary }]}
          onPress={() => {
            if (chat.trim()) {
              session?.sendChat(chat.trim());
              setChat("");
            }
          }}
        >
          <Text style={{ color: palette.primaryText, fontWeight: "700" }}>➤</Text>
        </Pressable>
      </View>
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
  playerRow: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 8 },
  gameChip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, marginRight: 8, borderWidth: 1 },
  chatBox: { marginTop: 10, gap: 6 },
  chatMsg: { paddingVertical: 2 },
  reactions: { flexDirection: "row", justifyContent: "space-between", marginTop: 10 },
  reactionBtn: { width: 44, height: 44, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  input: { flex: 1, borderWidth: 1, borderRadius: 12, padding: 12, marginTop: 10 },
  sendBtn: { width: 48, borderRadius: 12, alignItems: "center", justifyContent: "center", marginTop: 10 },
});
