import React, { useState } from "react";
import { View, Text, Pressable, StyleSheet, ScrollView, FlatList, ActivityIndicator, Alert } from "react-native";
import { useRouter } from "expo-router";
import { useTheme } from "../src/theme";
import { useProfile } from "../src/profile/store";
import { useLocal } from "../src/session/localStore";

/** Bluetooth direct RÉEL : permissions runtime, hôte (serveur RFCOMM) ou client (découverte + connexion). */
export default function BluetoothScreen() {
  const router = useRouter();
  const { palette } = useTheme();
  const profile = useProfile((s) => s.profile);
  const { connect, host, discover, connectTo, state, detail, peers, lastError, kind } = useLocal();
  const [busy, setBusy] = useState(false);

  const doConnect = async () => {
    if (!profile) return;
    setBusy(true);
    await connect("bluetooth", { id: profile.id, name: profile.name });
    setBusy(false);
  };

  const doHost = async () => {
    setBusy(true);
    await host();
    setBusy(false);
  };

  const doDiscover = async () => {
    setBusy(true);
    await discover();
    setBusy(false);
  };

  const connected = state === "connected" || state === "playing";

  return (
    <ScrollView style={[styles.container, { backgroundColor: palette.bg }]} contentContainerStyle={{ padding: 20 }}>
      <Text style={[styles.h, { color: palette.text }]}>📶 Bluetooth direct</Text>
      <Text style={[styles.p, { color: palette.textMuted }]}>
        Vrai transport RFCOMM natif (APK requise) : hôte = serveur, client = découverte + connexion. Pas besoin d'Internet.
      </Text>

      <View style={[styles.stateBox, { backgroundColor: palette.surface, borderColor: palette.border }]}>
        <Text style={[styles.stateLabel, { color: palette.textMuted }]}>État du transport</Text>
        <Text style={[styles.state, { color: palette.text }]}>{kind ? `${kind} — ${state}` : "idle"}</Text>
        {detail ? <Text style={[styles.detail, { color: palette.textMuted }]}>{detail}</Text> : null}
        {lastError ? <Text style={[styles.detail, { color: palette.danger }]}>{lastError}</Text> : null}
      </View>

      {kind === null && (
        <Pressable style={[styles.btn, { backgroundColor: palette.primary }]} onPress={doConnect} disabled={busy}>
          <Text style={[styles.btnText, { color: palette.primaryText }]}>{busy ? "Connexion…" : "Activer le Bluetooth"}</Text>
        </Pressable>
      )}

      {kind === "bluetooth" && !connected && (
        <>
          <Pressable style={[styles.btn, { backgroundColor: palette.primary }]} onPress={doHost} disabled={busy}>
            <Text style={[styles.btnText, { color: palette.primaryText }]}>👑 Héberger un salon</Text>
          </Pressable>
          <Pressable style={[styles.btn, styles.alt, { borderColor: palette.primary }]} onPress={doDiscover} disabled={busy}>
            <Text style={[styles.btnText, { color: palette.primary }]}>
              {busy ? "Recherche…" : "🔍 Rechercher des appareils"}
            </Text>
          </Pressable>
          {busy && state === "discovering" && <ActivityIndicator color={palette.primary} style={{ marginTop: 10 }} />}
          <FlatList
            data={peers}
            keyExtractor={(p) => p.address}
            style={{ marginTop: 12 }}
            renderItem={({ item }) => (
              <Pressable
                style={[styles.peer, { backgroundColor: palette.surface, borderColor: palette.border }]}
                onPress={() => {
                  Alert.alert("Se connecter", `Se connecter à ${item.name} ?`, [
                    { text: "Annuler", style: "cancel" },
                    { text: "Connecter", onPress: () => void connectTo(item.address) },
                  ]);
                }}
              >
                <Text style={{ color: palette.text, fontWeight: "600" }}>{item.name}</Text>
                <Text style={{ color: palette.textMuted, fontSize: 11 }}>{item.address}</Text>
              </Pressable>
            )}
          />
        </>
      )}

      {connected && (
        <Pressable
          style={[styles.btn, { backgroundColor: palette.success }]}
          onPress={() => router.push("/local")}
        >
          <Text style={[styles.btnText, { color: "#fff" }]}>✅ Ouvrir le salon local</Text>
        </Pressable>
      )}

      <Text style={[styles.note, { color: palette.textMuted }]}>
        ⚠️ Nécessite une APK native (pas Expo Go) et les permissions Bluetooth/localisation. Teste avec 2 téléphones :
        un héberge, l'autre recherche et se connecte.
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  h: { fontSize: 22, fontWeight: "800" },
  p: { fontSize: 14, lineHeight: 20, marginTop: 10 },
  stateBox: { borderWidth: 1, borderRadius: 14, padding: 14, marginTop: 18 },
  stateLabel: { fontSize: 11, textTransform: "uppercase", letterSpacing: 1 },
  state: { fontSize: 17, fontWeight: "700", marginTop: 4 },
  detail: { fontSize: 13, marginTop: 6, lineHeight: 18 },
  btn: { borderRadius: 12, paddingVertical: 14, alignItems: "center", marginTop: 14 },
  alt: { borderWidth: 2, backgroundColor: "transparent" },
  btnText: { fontWeight: "700" },
  peer: { borderWidth: 1, borderRadius: 12, padding: 14, marginBottom: 8 },
  note: { marginTop: 20, fontSize: 12, lineHeight: 18 },
});
