import React, { useState } from "react";
import { View, Text, Pressable, StyleSheet, ScrollView, TextInput, ActivityIndicator } from "react-native";
import Constants from "expo-constants";
import { useTheme } from "../src/theme";
import { useProfile, newProfile } from "../src/profile/store";
import { Appearance } from "../src/storage";
import {
  checkForUpdate,
  downloadUpdate,
  installApk,
  canInstallPackages,
  openInstallSettings,
  cleanupOldDownloads,
  UpdateInfo,
} from "../src/updates";

type UpdateState =
  | { kind: "idle" }
  | { kind: "checking" }
  | { kind: "uptodate" }
  | { kind: "available"; update: UpdateInfo }
  | { kind: "downloading"; update: UpdateInfo; percent: number }
  | { kind: "ready"; fileUri: string; update: UpdateInfo }
  | { kind: "installing" }
  | { kind: "error"; message: string };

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

  const currentVersion = Constants.expoConfig?.version ?? "0.1.0";
  const [upd, setUpd] = useState<UpdateState>({ kind: "idle" });

  const onCheck = async () => {
    setUpd({ kind: "checking" });
    try {
      const update = await checkForUpdate(currentVersion);
      setUpd(update ? { kind: "available", update } : { kind: "uptodate" });
    } catch (e) {
      setUpd({ kind: "error", message: String(e) });
    }
  };

  const onDownloadAndInstall = async () => {
    if (upd.kind !== "available") return;
    setUpd({ kind: "downloading", update: upd.update, percent: 0 });
    try {
      const fileUri = await downloadUpdate(upd.update, (percent) =>
        setUpd({ kind: "downloading", update: upd.update, percent })
      );
      setUpd({ kind: "ready", fileUri, update: upd.update });
      // permission d'installation ?
      if (!(await canInstallPackages())) {
        await openInstallSettings();
        setUpd({ kind: "error", message: "Autorise Junto à installer des packages dans les réglages, puis relance l'installation." });
        return;
      }
      setUpd({ kind: "installing" });
      await installApk(fileUri);
      // L'installation est lancée dans l'installateur système : on supprime
      // l'APK téléchargé pour ne pas occuper d'espace inutilement.
      await cleanupOldDownloads();
      setUpd({ kind: "uptodate" });
    } catch (e) {
      setUpd({ kind: "error", message: String(e) });
    }
  };

  return (
    <ScrollView style={[styles.container, { backgroundColor: palette.bg }]} contentContainerStyle={{ padding: 20 }}>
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

      <Text style={[styles.h, { color: palette.text, marginTop: 24 }]}>Mise à jour de l'application</Text>
      <View style={[styles.box, { backgroundColor: palette.surface, borderColor: palette.border }]}>
        <Text style={[styles.p, { color: palette.text }]}>Version installée : {currentVersion}</Text>
        {upd.kind === "idle" && (
          <Pressable style={[styles.btn, { backgroundColor: palette.primary }]} onPress={onCheck}>
            <Text style={[styles.btnText, { color: palette.primaryText }]}>Rechercher une mise à jour</Text>
          </Pressable>
        )}
        {upd.kind === "checking" && (
          <View style={styles.rowCenter}>
            <ActivityIndicator color={palette.primary} />
            <Text style={[styles.p, { color: palette.textMuted }]}>Recherche sur GitHub…</Text>
          </View>
        )}
        {upd.kind === "uptodate" && (
          <Text style={[styles.p, { color: palette.success }]}>✅ Vous êtes à jour.</Text>
        )}
        {upd.kind === "available" && (
          <>
            <Text style={[styles.p, { color: palette.text }]}>
              Nouvelle version : {upd.update.tag} ({(upd.update.size / 1048576).toFixed(1)} Mo)
            </Text>
            <Pressable style={[styles.btn, { backgroundColor: palette.accent }]} onPress={onDownloadAndInstall}>
              <Text style={[styles.btnText, { color: "#14121F" }]}>Télécharger et installer {upd.update.tag}</Text>
            </Pressable>
          </>
        )}
        {upd.kind === "downloading" && (
          <View>
            <Text style={[styles.p, { color: palette.text }]}>Téléchargement de {upd.update.tag}… {upd.percent}%</Text>
            <View style={[styles.progressBar, { backgroundColor: palette.surfaceAlt }]}>
              <View style={{ width: `${upd.percent}%`, height: 8, borderRadius: 4, backgroundColor: palette.primary }} />
            </View>
          </View>
        )}
        {upd.kind === "ready" && (
          <Text style={[styles.p, { color: palette.textMuted }]}>
            APK téléchargée. Relance l'installation si l'installateur ne s'est pas ouvert.
          </Text>
        )}
        {upd.kind === "installing" && (
          <Text style={[styles.p, { color: palette.text }]}>
            Installateur ouvert… Après validation, l'ancienne APK téléchargée est supprimée automatiquement.
          </Text>
        )}
        {upd.kind === "error" && (
          <>
            <Text style={[styles.p, { color: palette.danger }]}>{upd.message}</Text>
            <Pressable style={[styles.btn, { backgroundColor: palette.surfaceAlt }]} onPress={onCheck}>
              <Text style={[styles.btnText, { color: palette.text }]}>Réessayer</Text>
            </Pressable>
          </>
        )}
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
  progressBar: { height: 8, borderRadius: 4, marginTop: 8, overflow: "hidden" },
});
