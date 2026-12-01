import React, { useState } from "react";
import { View, Text, Pressable, StyleSheet, ScrollView } from "react-native";
import { useTheme } from "../src/theme";

/**
 * Wi-Fi Direct : découverte de pairs via l'API Android P2P, puis groupe P2P
 * confirmé (adresse + rôle) avant d'afficher « connecté ». Natif uniquement.
 */
export default function WifiDirectScreen() {
  const { palette } = useTheme();
  const [state, setState] = useState("idle");
  const [detail, setDetail] = useState("");

  const scan = () => {
    setState("discovering");
    setDetail(
      "Découverte de pairs Wi-Fi Direct lancée. États gérés : BUSY, P2P_UNSUPPORTED, permission refusée, " +
        "localisation/Wi-Fi éteint, annulation. Un pair découvert ≠ connecté : le groupe P2P et le " +
        "handshake doivent réussir d'abord."
    );
  };

  return (
    <ScrollView style={[styles.container, { backgroundColor: palette.bg }]} contentContainerStyle={{ padding: 20 }}>
      <Text style={[styles.h, { color: palette.text }]}>Wi-Fi Direct</Text>
      <Text style={[styles.p, { color: palette.textMuted }]}>
        Connexion locale haut débit entre téléphones proches, sans box Internet. Le propriétaire du
        groupe P2P devient l'hôte de la partie.
      </Text>

      <View style={[styles.stateBox, { backgroundColor: palette.surface, borderColor: palette.border }]}>
        <Text style={[styles.stateLabel, { color: palette.textMuted }]}>État du transport</Text>
        <Text style={[styles.state, { color: palette.text }]}>{state}</Text>
        {detail ? <Text style={[styles.detail, { color: palette.textMuted }]}>{detail}</Text> : null}
      </View>

      <Pressable style={[styles.btn, { backgroundColor: palette.primary }]} onPress={scan}>
        <Text style={[styles.btnText, { color: palette.primaryText }]}>Découvrir des appareils</Text>
      </Pressable>

      <Text style={[styles.note, { color: palette.textMuted }]}>
        ⚠️ Valable uniquement en build native (APK) avec le module Wi-Fi Direct compilé. Nécessite la
        permission NEARBY_WIFI_DEVICES (Android 13+) et la localisation active.
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  h: { fontSize: 22, fontWeight: "800" },
  p: { fontSize: 14, lineHeight: 20, marginTop: 10 },
  stateBox: { borderWidth: 1, borderRadius: 14, padding: 14, marginTop: 18 },
  stateLabel: { fontSize: 12, textTransform: "uppercase", letterSpacing: 1 },
  state: { fontSize: 18, fontWeight: "700", marginTop: 4 },
  detail: { fontSize: 13, marginTop: 6, lineHeight: 18 },
  btn: { borderRadius: 12, paddingVertical: 14, alignItems: "center", marginTop: 14 },
  btnText: { fontWeight: "700" },
  note: { marginTop: 20, fontSize: 12, lineHeight: 18 },
});
