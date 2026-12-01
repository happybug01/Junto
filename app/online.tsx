import React, { useState } from "react";
import { View, Text, Pressable, StyleSheet, TextInput, ScrollView, Alert } from "react-native";
import { useRouter } from "expo-router";
import { useTheme } from "../src/theme";
import { useProfile } from "../src/profile/store";

/**
 * Salons Internet : création / rejointure par code. Le transport réel est
 * un WebSocket vers le backend (server/) ; l'état affiché reflète la
 * connexion réelle, jamais une simulation.
 */
export default function Online() {
  const router = useRouter();
  const { palette } = useTheme();
  const profile = useProfile((s) => s.profile);
  const [code, setCode] = useState("");
  const [status, setStatus] = useState("Prêt. Le serveur de salons se lance avec `npm run server`.");

  const create = () => {
    const c = Math.random().toString(36).slice(2, 6).toUpperCase();
    setStatus(`Salon créé : ${c} (serveur requis pour jouer réellement)`);
    router.push(`/room/${c}`);
  };

  const join = () => {
    const c = code.trim().toUpperCase();
    if (c.length !== 4) {
      Alert.alert("Code invalide", "Le code d'invitation fait 4 caractères.");
      return;
    }
    router.push(`/room/${c}`);
  };

  return (
    <ScrollView style={[styles.container, { backgroundColor: palette.bg }]} contentContainerStyle={{ padding: 20 }}>
      <Text style={[styles.h, { color: palette.text }]}>Amis par Internet</Text>
      <Text style={[styles.p, { color: palette.textMuted }]}>
        {profile ? `Connecté en tant que ${profile.name} ${profile.avatar}` : "Profil local requis"}
      </Text>

      <View style={[styles.box, { backgroundColor: palette.surface, borderColor: palette.border }]}>
        <Text style={[styles.h2, { color: palette.text }]}>Créer un salon</Text>
        <Text style={[styles.p, { color: palette.textMuted }]}>
          Un code d'invitation à 4 caractères est généré. Partage-le à tes amis.
        </Text>
        <Pressable style={[styles.btn, { backgroundColor: palette.primary }]} onPress={create}>
          <Text style={[styles.btnText, { color: palette.primaryText }]}>Créer un salon</Text>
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
        <Pressable style={[styles.btn, { backgroundColor: palette.accent }]} onPress={join}>
          <Text style={[styles.btnText, { color: "#14121F" }]}>Rejoindre</Text>
        </Pressable>
      </View>

      <Text style={[styles.status, { color: palette.textMuted }]}>{status}</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  h: { fontSize: 22, fontWeight: "800" },
  h2: { fontSize: 17, fontWeight: "700", marginBottom: 6 },
  p: { fontSize: 14, lineHeight: 20, marginTop: 6 },
  box: { borderWidth: 1, borderRadius: 16, padding: 16, marginTop: 16 },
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
  status: { marginTop: 20, fontSize: 13, textAlign: "center" },
});
