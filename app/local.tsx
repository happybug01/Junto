import React, { useState } from "react";
import { View, Text, Pressable, StyleSheet, ScrollView, TextInput } from "react-native";
import { useRouter } from "expo-router";
import { useTheme } from "../src/theme";
import { useProfile } from "../src/profile/store";
import { useLocal } from "../src/session/localStore";
import { REACTIONS } from "../src/transport/types";

/** Salon local (Bluetooth / Wi-Fi Direct) : joueurs présents, chat réel via le transport radio. */
export default function LocalRoom() {
  const router = useRouter();
  const { palette } = useTheme();
  const profile = useProfile((s) => s.profile);
  const { kind, state, detail, messages, sendChat, sendReaction, selfName } = useLocal();
  const [chat, setChat] = useState("");

  return (
    <ScrollView style={[styles.container, { backgroundColor: palette.bg }]} contentContainerStyle={{ padding: 16 }}>
      <Text style={[styles.h, { color: palette.text }]}>Salon local {kind === "bluetooth" ? "📶 Bluetooth" : "📡 Wi-Fi Direct"}</Text>
      <Text style={[styles.p, { color: palette.textMuted }]}>Transport : {kind} · État : {state}{detail ? ` — ${detail}` : ""}</Text>

      <View style={[styles.box, { backgroundColor: palette.surface, borderColor: palette.border }]}>
        <Text style={[styles.label, { color: palette.textMuted }]}>Joueurs</Text>
        <View style={styles.playerRow}>
          <Text style={{ fontSize: 20 }}>{profile?.avatar ?? "😀"}</Text>
          <Text style={{ color: palette.text, fontWeight: "700" }}>{selfName || profile?.name} (toi)</Text>
        </View>
        <Text style={[styles.p, { color: palette.textMuted, fontSize: 12, marginTop: 6 }]}>
          Les joueurs connectés apparaissent ici via le handshake « hello ».
        </Text>
      </View>

      <Text style={[styles.h2, { color: palette.text }]}>Chat (transport réel)</Text>
      <View style={styles.chatBox}>
        {messages.length === 0 && <Text style={{ color: palette.textMuted, fontSize: 13 }}>Aucun message.</Text>}
        {messages.map((m) => (
          <Text key={m.id} style={{ color: palette.text, fontSize: 14, marginBottom: 4 }}>
            {m.kind === "reaction" ? m.reaction : m.text}
          </Text>
        ))}
      </View>
      <View style={styles.reactions}>
        {REACTIONS.map((r) => (
          <Pressable key={r} style={[styles.reactionBtn, { backgroundColor: palette.surfaceAlt }]} onPress={() => sendReaction(r)}>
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
              sendChat(chat.trim());
              setChat("");
            }
          }}
        >
          <Text style={{ color: palette.primaryText, fontWeight: "700" }}>➤</Text>
        </Pressable>
      </View>

      <Pressable
        style={[styles.btn, { backgroundColor: palette.primary, marginTop: 20 }]}
        onPress={() => router.push("/catalog?cat=arcade")}
      >
        <Text style={[styles.btnText, { color: palette.primaryText }]}>Choisir un jeu à lancer</Text>
      </Pressable>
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
  chatBox: { marginTop: 10 },
  reactions: { flexDirection: "row", justifyContent: "space-between", marginTop: 10 },
  reactionBtn: { width: 44, height: 44, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  input: { flex: 1, borderWidth: 1, borderRadius: 12, padding: 12, marginTop: 10 },
  sendBtn: { width: 48, borderRadius: 12, alignItems: "center", justifyContent: "center", marginTop: 10 },
  btn: { borderRadius: 12, paddingVertical: 14, alignItems: "center" },
  btnText: { fontWeight: "700" },
});
