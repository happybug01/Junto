import React, { useEffect, useState } from "react";
import { View, Text, Pressable, StyleSheet, TextInput, ScrollView, Alert } from "react-native";
import { useRouter } from "expo-router";
import { useTheme } from "../src/theme";
import { useProfile } from "../src/profile/store";
import { useOnline } from "../src/session/sessionStore";
import AsyncStorage from "@react-native-async-storage/async-storage";

/**
 * Salons Internet : connexion réelle au backend WebSocket (server/),
 * création de salon (code 4 caractères) ou rejointure par code.
 */
export default function Online() {
  const router = useRouter();
  const { palette } = useTheme();
  const profile = useProfile((s) => s.profile);
  const { connect, createRoom, joinRoom, state, stateDetail, lastError, serverUrl, setServerUrl } = useOnline();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [url, setUrl] = useState("");

  useEffect(() => {
    void AsyncStorage.getItem("junto.serverUrl").then((v) => setUrl(v || "ws://localhost:8787"));
    if (profile) {
      connect({ id: profile.id, name: profile.name, avatar: profile.avatar }).catch((e) =>
        Alert.alert("Connexion impossible", String(e))
      );
    }
    return () => {
      void useOnline.getState().reset();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile?.id]);

  const onCreate = async () => {
    setBusy(true);
    try {
      const c = await createRoom();
      if (c) router.push(`/room/${c}`);
      else Alert.alert("Erreur", lastError || "Le serveur n'a pas renvoyé de code");
    } catch (e) {
      Alert.alert("Erreur", String(e));
    } finally {
      setBusy(false);
    }
  };

  const onJoin = async () => {
    const c = code.trim().toUpperCase();
    if (c.length !== 4) {
      Alert.alert("Code invalide", "Le code d'invitation fait 4 caractères.");
      return;
    }
    setBusy(true);
    try {
      await joinRoom(c);
      router.push(`/room/${c}`);
    } catch (e) {
      Alert.alert("Impossible de rejoindre", String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView style={[styles.container, { backgroundColor: palette.bg }]} contentContainerStyle={{ padding: 20 }}>
      <Text style={[styles.h, { color: palette.text }]}>Amis par Internet</Text>
      <Text style={[styles.p, { color: palette.textMuted }]}>
        {profile ? `${profile.name} ${profile.avatar}` : "Profil local requis"}
      </Text>
      <Text style={[styles.p, { color: palette.textMuted, marginTop: 8 }]}>Serveur WebSocket :</Text>
      <View style={{ flexDirection: "row", gap: 8, marginTop: 6 }}>
        <TextInput
          value={url}
          onChangeText={setUrl}
          placeholder="ws://IP-ou-domaine:8787"
          placeholderTextColor={palette.textMuted}
          autoCapitalize="none"
          style={[styles.urlInput, { backgroundColor: palette.surface, color: palette.text, borderColor: palette.border }]}
        />
        <Pressable
          style={[styles.urlBtn, { backgroundColor: palette.accent }]}
          onPress={() => {
            setServerUrl(url.trim());
            if (profile) void connect({ id: profile.id, name: profile.name, avatar: profile.avatar });
          }}
        >
          <Text style={{ fontWeight: "800", color: "#14121F" }}>OK</Text>
        </Pressable>
      </View>
      <Text style={[styles.p, { color: palette.textMuted, fontSize: 12, marginTop: 4 }]}>
        Actuel : {serverUrl || url || "ws://localhost:8787"} — lance le serveur avec `npm run server` sur une machine du même réseau, puis mets son IP ici.
      </Text>

      <View style={[styles.stateBox, { backgroundColor: palette.surface, borderColor: palette.border }]}>
        <Text style={[styles.stateLabel, { color: palette.textMuted }]}>Connexion</Text>
        <Text style={[styles.state, { color: palette.text }]}>{state}</Text>
        {stateDetail ? <Text style={[styles.detail, { color: palette.textMuted }]}>{stateDetail}</Text> : null}
        {lastError ? <Text style={[styles.detail, { color: palette.danger }]}>{lastError}</Text> : null}
      </View>

      <View style={[styles.box, { backgroundColor: palette.surface, borderColor: palette.border }]}>
        <Text style={[styles.h2, { color: palette.text }]}>Créer un salon</Text>
        <Text style={[styles.p, { color: palette.textMuted }]}>
          Un code d'invitation à 4 caractères est généré par le serveur. Partage-le à tes amis.
        </Text>
        <Pressable
          style={[styles.btn, { backgroundColor: palette.primary, opacity: busy ? 0.6 : 1 }]}
          onPress={onCreate}
          disabled={busy || state !== "connected"}
        >
          <Text style={[styles.btnText, { color: palette.primaryText }]}>
            {state === "connected" ? "Créer un salon" : `Connexion… (${state})`}
          </Text>
        </Pressable>
      </View>

      <View style={[styles.box, { backgroundColor: palette.surface, borderColor: palette.border }]}>
        <Text style={[styles.h2, { color: palette.text }]}>Rejoindre avec un code</Text>
        <TextInput
          value={code}
          onChangeText={(t) => setCode(t.toUpperCase())}
          maxLength={4}
          autoCapitalize="characters"
          placeholder="CODE"
          placeholderTextColor={palette.textMuted}
          style={[styles.input, { backgroundColor: palette.bg, color: palette.text, borderColor: palette.border }]}
        />
        <Pressable
          style={[styles.btn, { backgroundColor: palette.accent, opacity: busy ? 0.6 : 1 }]}
          onPress={onJoin}
          disabled={busy || state !== "connected"}
        >
          <Text style={[styles.btnText, { color: "#14121F" }]}>Rejoindre</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  h: { fontSize: 22, fontWeight: "800" },
  h2: { fontSize: 17, fontWeight: "700", marginBottom: 6 },
  p: { fontSize: 14, lineHeight: 20, marginTop: 6 },
  box: { borderWidth: 1, borderRadius: 16, padding: 16, marginTop: 16 },
  stateBox: { borderWidth: 1, borderRadius: 14, padding: 14, marginTop: 14 },
  stateLabel: { fontSize: 11, textTransform: "uppercase", letterSpacing: 1 },
  state: { fontSize: 17, fontWeight: "700", marginTop: 4 },
  detail: { fontSize: 12, marginTop: 4, lineHeight: 17 },
  btn: { borderRadius: 12, paddingVertical: 14, alignItems: "center", marginTop: 14 },
  btnText: { fontWeight: "700" },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 14,
    fontSize: 20,
    letterSpacing: 6,
    textAlign: "center",
    marginTop: 10,
    fontWeight: "700",
  },
  urlInput: { flex: 1, borderWidth: 1, borderRadius: 12, padding: 12, fontSize: 14 },
  urlBtn: { borderRadius: 12, paddingHorizontal: 16, alignItems: "center", justifyContent: "center" },
});
