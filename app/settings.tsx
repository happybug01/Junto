import React, { useState } from "react";
import { View, Text, Pressable, StyleSheet, ScrollView, TextInput } from "react-native";
import { useTheme } from "../src/theme";
import { useProfile, newProfile } from "../src/profile/store";
import { Appearance } from "../src/storage";
import { UpdatePanel } from "../src/updates/UpdatePanel";

/** Paramètres : profil, apparence Clair/Sombre/Système, diagnostic. */
export default function Settings() {
  const { palette, appearance, setAppearance } = useTheme();
  const profile = useProfile((s) => s.profile);
  const setProfile = useProfile((s) => s.setProfile);
  const [name, setName] = useState(profile?.name ?? "");

  const options: { v: Appearance; label: string }[] = [
    { v: "light", label: "☀️ Clair" },
    { v: "dark", label: "🌙 Sombre" },
    { v: "system", label: "⚙️ Système" },
  ];

  return (
    <ScrollView style={[styles.container, { backgroundColor: palette.bg }]} contentContainerStyle={{ padding: 20 }}>
      <Text style={[styles.h, { color: palette.text, marginTop: 24 }]}>Mise à jour de l'application</Text>
      <UpdatePanel />

      <Text style={[styles.h, { color: palette.text }]}>Profil</Text>
      <View style={[styles.box, { backgroundColor: palette.surface, borderColor: palette.border }]}>
        <Text style={{ fontSize: 34 }}>{profile?.avatar ?? "😀"}</Text>
        <TextInput
          value={name}
          onChangeText={setName}
          onEndEditing={() => profile && setProfile({ ...profile, name: name.trim() || profile.name })}
          placeholder="Nom d'affichage"
          placeholderTextColor={palette.textMuted}
          style={[styles.input, { color: palette.text, borderColor: palette.border }]}
        />
        <Text style={[styles.p, { color: palette.textMuted }]}>
          Niveau {profile?.level ?? 1} · {profile?.xp ?? 0} XP — profil 100 % local, aucune fausse identité de compte.
        </Text>
        <Pressable
          style={[styles.btn, { backgroundColor: palette.surfaceAlt }]}
          onPress={() => setProfile(newProfile(name))}
        >
          <Text style={{ color: palette.text, fontWeight: "700" }}>Nouveau profil aléatoire</Text>
        </Pressable>
      </View>

      <Text style={[styles.h, { color: palette.text, marginTop: 24 }]}>Apparence</Text>
      <View style={styles.row}>
        {options.map((o) => (
          <Pressable
            key={o.v}
            onPress={() => setAppearance(o.v)}
            style={[
              styles.opt,
              {
                backgroundColor: appearance === o.v ? palette.primary : palette.surface,
                borderColor: palette.border,
              },
            ]}
          >
            <Text style={{ color: appearance === o.v ? palette.primaryText : palette.text, fontWeight: "700" }}>
              {o.label}
            </Text>
          </Pressable>
        ))}
      </View>

      <Text style={[styles.h, { color: palette.text, marginTop: 24 }]}>Diagnostic de connexion</Text>
      <View style={[styles.box, { backgroundColor: palette.surface, borderColor: palette.border }]}>
        <Text style={[styles.p, { color: palette.text }]}>Internet : séparé du Bluetooth et du Wi-Fi local.</Text>
        <Text style={[styles.p, { color: palette.text }]}>Bluetooth : état affiché uniquement après handshake RFCOMM réel.</Text>
        <Text style={[styles.p, { color: palette.text }]}>Wi-Fi Direct : « connecté » exige groupe P2P confirmé + handshake.</Text>
        <Text style={[styles.p, { color: palette.textMuted, marginTop: 8 }]}>
          Hors ligne : le mode Solo reste pleinement jouable sans aucune connexion.
        </Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  h: { fontSize: 20, fontWeight: "800" },
  box: { borderWidth: 1, borderRadius: 16, padding: 16, marginTop: 12 },
  input: { borderWidth: 1, borderRadius: 10, padding: 12, marginTop: 10, fontSize: 16 },
  p: { fontSize: 13, lineHeight: 18, marginTop: 6 },
  row: { flexDirection: "row", gap: 10, marginTop: 12 },
  opt: { flex: 1, borderWidth: 1, borderRadius: 12, paddingVertical: 14, alignItems: "center" },
  btn: { borderRadius: 12, paddingVertical: 12, alignItems: "center", marginTop: 12 },
  btnText: { fontWeight: "700" },
  rowCenter: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 10 },
  updateRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  updateBtn: { marginTop: 0, paddingHorizontal: 18, paddingVertical: 12 },
  progressBar: { height: 8, borderRadius: 4, marginTop: 8, overflow: "hidden" },
});
