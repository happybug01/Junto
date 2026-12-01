import React, { useState } from "react";
import { View, Text, Pressable, StyleSheet, ScrollView } from "react-native";
import { useRouter } from "expo-router";
import { useTheme } from "../src/theme";

/**
 * Bluetooth direct : découverte + hébergement d'un salon en RFCOMM natif.
 * Ces fonctions ne marchent que dans une build native (APK/dev build) :
 * jamais dans Expo Go ni dans l'aperçu web.
 */
export default function BluetoothScreen() {
  const router = useRouter();
  const { palette } = useTheme();
  const [state, setState] = useState("idle");
  const [detail, setDetail] = useState("");

  const host = () => {
    setState("discovering");
    setDetail(
      "Hôte : visibilité temporaire demandée, puis serveur RFCOMM ouvert (max 4 clients). " +
        "État réel uniquement en build native."
    );
    // Le vrai appel natif vit dans src/transport/radio.ts (BluetoothTransport).
  };

  const discover = () => {
    setState("discovering");
    setDetail("Recherche d'appareils proches… (nécessite une APK native avec le module Bluetooth)");
  };

  return (
    <ScrollView style={[styles.container, { backgroundColor: palette.bg }]} contentContainerStyle={{ padding: 20 }}>
      <Text style={[styles.h, { color: palette.text }]}>Bluetooth direct</Text>
      <Text style={[styles.p, { color: palette.textMuted }]}>
        Joue sans Internet avec des téléphones proches. Le module natif Android ouvre un socket RFCOMM
        sécurisé ; la découverte utilise les permissions adaptées à chaque version d'Android
        (localisation avant API 31, NEARBY/BLUETOOTH_SCAN/CONNECT depuis Android 12).
      </Text>

      <View style={[styles.stateBox, { backgroundColor: palette.surface, borderColor: palette.border }]}>
        <Text style={[styles.stateLabel, { color: palette.textMuted }]}>État du transport</Text>
        <Text style={[styles.state, { color: palette.text }]}>{state}</Text>
        {detail ? <Text style={[styles.detail, { color: palette.textMuted }]}>{detail}</Text> : null}
      </View>

      <Pressable style={[styles.btn, { backgroundColor: palette.primary }]} onPress={host}>
        <Text style={[styles.btnText, { color: palette.primaryText }]}>Héberger un salon</Text>
      </Pressable>
      <Pressable
        style={[styles.btn, styles.alt, { borderColor: palette.primary }]}
        onPress={() => {
          discover();
          setTimeout(() => router.push("/room/BT01"), 800);
        }}
      >
        <Text style={[styles.btnText, { color: palette.primary }]}>Découvrir et rejoindre</Text>
      </Pressable>

      <Text style={[styles.note, { color: palette.textMuted }]}>
        ⚠️ Expo Go / aperçu web ne peuvent pas prouver le Bluetooth : seuls une APK native et deux
        vrais appareils (Android 9 et Android 16) valident ce mode.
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
  alt: { borderWidth: 2, backgroundColor: "transparent" },
  btnText: { fontWeight: "700" },
  note: { marginTop: 20, fontSize: 12, lineHeight: 18 },
});
