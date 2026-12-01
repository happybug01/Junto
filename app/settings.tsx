import React, { useState } from "react";
import { View, Text, Pressable, StyleSheet, ScrollView, TextInput, ActivityIndicator } from "react-native";
import Constants from "expo-constants";
import { useTheme } from "../src/theme";
import { useProfile, newProfile } from "../src/profile/store";
import { Appearance } from "../src/storage";
import {
  checkForUpdate,
  downloadUpdate,
  installApkWithProgress,
  canInstallPackages,
  openInstallSettings,
  cleanupOldDownloads,
  formatSpeed,
  formatEta,
  formatBytes,
  UpdateInfo,
  DownloadStats,
  InstallProgress,
} from "../src/updates";

type UpdateState =
  | { kind: "idle" }
  | { kind: "checking" }
  | { kind: "uptodate" }
  | { kind: "done"; update: UpdateInfo; freedBytes: number }
  | { kind: "available"; update: UpdateInfo }
  | { kind: "downloading"; update: UpdateInfo; stats: DownloadStats }
  | { kind: "installing"; update: UpdateInfo; progress: InstallProgress }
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
    const update = upd.update;
    setUpd({ kind: "downloading", update, stats: { percent: 0, speedBytesPerSec: 0, etaSec: null } });
    try {
      // 1. téléchargement avec % + vitesse + ETA
      const fileUri = await downloadUpdate(update, (stats) =>
        setUpd({ kind: "downloading", update, stats })
      );
      // 2. permission d'installation ?
      if (!(await canInstallPackages())) {
        await openInstallSettings();
        setUpd({ kind: "error", message: "Autorise Junto à installer des packages dans les réglages, puis relance." });
        return;
      }
      // 3. installation avec pourcentage réel (PackageInstaller.Session côté natif)
      setUpd({ kind: "installing", update, progress: { sessionId: 0, status: "writing", progress: 0, message: "Préparation…" } });
      const unsubscribe = await installApkWithProgress(fileUri, (progress) => {
        setUpd({ kind: "installing", update, progress });
        if (progress.status === "success") {
          // 4. nouvelle version installée : on supprime l'APK téléchargée
          void cleanupOldDownloads().then((freed) => {
            setUpd({ kind: "done", update, freedBytes: freed });
          });
        }
      });
      setTimeout(() => unsubscribe(), 120000); // sécurité : désabonnement après 2 min
    } catch (e) {
      setUpd({ kind: "error", message: String(e) });
    }
  };

  return (
    <ScrollView style={[styles.container, { backgroundColor: palette.bg }]} contentContainerStyle={{ padding: 20 }}>
<Text style={[styles.h, { color: palette.text, marginTop: 24 }]}>Mise à jour de l'application</Text>
      <View style={[styles.box, { backgroundColor: palette.surface, borderColor: palette.border }]}>
        <View style={styles.updateRow}>
          <View>
            <Text style={[styles.p, { color: palette.textMuted, fontSize: 12, textTransform: "uppercase", letterSpacing: 1 }]}>Version actuelle</Text>
            <Text style={[styles.p, { color: palette.text, fontSize: 20, fontWeight: "800" }]}>{currentVersion}</Text>
          </View>
          {upd.kind === "idle" && (
            <Pressable style={[styles.btn, styles.updateBtn, { backgroundColor: palette.primary }]} onPress={onCheck}>
              <Text style={[styles.btnText, { color: palette.primaryText }]}>🔄 Mise à jour</Text>
            </Pressable>
          )}
          {upd.kind !== "idle" && upd.kind !== "available" && upd.kind !== "downloading" && upd.kind !== "installing" && upd.kind !== "done" && (
            <Pressable style={[styles.btn, styles.updateBtn, { backgroundColor: palette.surfaceAlt }]} onPress={onCheck}>
              <Text style={[styles.btnText, { color: palette.text }]}>🔄</Text>
            </Pressable>
          )}
        </View>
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
            <Text style={[styles.p, { color: palette.text }]}>
              Téléchargement de {upd.update.tag}… {upd.stats.percent} % · {formatSpeed(upd.stats.speedBytesPerSec)}
              {upd.stats.etaSec !== null ? ` · ${formatEta(upd.stats.etaSec)}` : ""}
            </Text>
            <View style={[styles.progressBar, { backgroundColor: palette.surfaceAlt }]}>
              <View style={{ width: `${upd.stats.percent}%`, height: 8, borderRadius: 4, backgroundColor: palette.primary }} />
            </View>
          </View>
        )}
        {upd.kind === "installing" && (
          <View>
            <Text style={[styles.p, { color: palette.text }]}>
              {upd.progress.status === "writing"
                ? `Préparation de l'installation… ${Math.round(upd.progress.progress * 100)} %`
                : upd.progress.status === "success"
                ? "✅ Installée !"
                : upd.progress.status === "pending_user_action"
                ? "Validation requise dans l'installateur système…"
                : upd.progress.status.startsWith("failure") || upd.progress.status === "aborted" || upd.progress.status === "blocked"
                ? `Échec de l'installation (${upd.progress.message || upd.progress.status})`
                : `Installation de ${upd.update.tag}… ${Math.round(upd.progress.progress * 100)} %`}
            </Text>
            <View style={[styles.progressBar, { backgroundColor: palette.surfaceAlt }]}>
              <View
                style={{
                  width: `${Math.round(upd.progress.progress * 100)}%`,
                  height: 8,
                  borderRadius: 4,
                  backgroundColor: upd.progress.status === "success" ? palette.success : palette.accent,
                }}
              />
            </View>
          </View>
        )}
        {upd.kind === "done" && (
          <Text style={[styles.p, { color: palette.success }]}>
            ✅ {upd.update.tag} installée. Ancienne APK supprimée du stockage ({formatBytes(upd.freedBytes)} libérés).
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
