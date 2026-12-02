/**
 * Panneau « Mise à jour » réutilisable (onglet dédié + section des réglages) :
 * version actuelle à côté du bouton, recherche GitHub, téléchargement
 * (% + vitesse + ETA), installation (% réel PackageInstaller), nettoyage auto.
 */
import React, { useState } from "react";
import { View, Text, Pressable, StyleSheet, ActivityIndicator } from "react-native";
import Constants from "expo-constants";
import { useTheme } from "../theme";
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
} from "./index";

type UpdateState =
  | { kind: "idle" }
  | { kind: "checking" }
  | { kind: "uptodate" }
  | { kind: "done"; update: UpdateInfo; freedBytes: number }
  | { kind: "available"; update: UpdateInfo }
  | { kind: "downloading"; update: UpdateInfo; stats: DownloadStats }
  | { kind: "installing"; update: UpdateInfo; progress: InstallProgress }
  | { kind: "error"; message: string };

export function UpdatePanel() {
  const { palette } = useTheme();
  const currentVersion = Constants.expoConfig?.version ?? "0.1.0";
  const [upd, setUpd] = useState<UpdateState>({ kind: "idle" });

  const onCheck = async () => {
    setUpd({ kind: "checking" });
    try {
      const update = await checkForUpdate(currentVersion);
      setUpd(update ? { kind: "available", update } : { kind: "uptodate" });
    } catch (e) {
      setUpd({ kind: "error", message: `Vérification : ${String(e)}` });
    }
  };

  const onDownloadAndInstall = async () => {
    if (upd.kind !== "available") return;
    const update = upd.update;
    let phase = "Mise à jour";
    setUpd({ kind: "downloading", update, stats: { percent: 0, speedBytesPerSec: 0, etaSec: null } });
    try {
      phase = "Téléchargement";
      const fileUri = await downloadUpdate(update, (stats) => setUpd({ kind: "downloading", update, stats }));
      if (!(await canInstallPackages())) {
        await openInstallSettings();
        setUpd({ kind: "error", message: "Autorise Junto à installer des packages dans les réglages, puis relance." });
        return;
      }
      phase = "Installation";
      setUpd({ kind: "installing", update, progress: { sessionId: 0, status: "writing", progress: 0, message: "Préparation…" } });
      const unsubscribe = await installApkWithProgress(fileUri, (progress) => {
        setUpd({ kind: "installing", update, progress });
        if (progress.status === "success") {
          void cleanupOldDownloads().then((freed) => setUpd({ kind: "done", update, freedBytes: freed }));
        }
      });
      setTimeout(() => unsubscribe(), 120000);
    } catch (e) {
      setUpd({ kind: "error", message: `${phase} : ${String(e)}` });
    }
  };

  return (
    <View style={[styles.box, { backgroundColor: palette.surface, borderColor: palette.border }]}>
      <View style={styles.updateRow}>
        <View>
          <Text style={[styles.label, { color: palette.textMuted }]}>Version actuelle</Text>
          <Text style={[styles.version, { color: palette.text }]}>{currentVersion}</Text>
        </View>
        {upd.kind === "idle" && (
          <Pressable style={[styles.btn, { backgroundColor: palette.primary }]} onPress={onCheck}>
            <Text style={[styles.btnText, { color: palette.primaryText }]}>🔄 Mise à jour</Text>
          </Pressable>
        )}
        {(upd.kind === "uptodate" || upd.kind === "error" || upd.kind === "done") && (
          <Pressable style={[styles.btn, { backgroundColor: palette.surfaceAlt }]} onPress={onCheck}>
            <Text style={[styles.btnText, { color: palette.text }]}>🔄</Text>
          </Pressable>
        )}
      </View>

      {upd.kind === "checking" && (
        <View style={styles.rowCenter}>
          <ActivityIndicator color={palette.primary} />
          <Text style={[styles.p, { color: palette.textMuted }]}>Recherche d'une nouvelle version sur GitHub…</Text>
        </View>
      )}
      {upd.kind === "uptodate" && <Text style={[styles.p, { color: palette.success }]}>✅ Vous êtes à jour ({currentVersion}).</Text>}
      {upd.kind === "available" && (
        <>
          <Text style={[styles.p, { color: palette.text, marginTop: 10 }]}>
            Nouvelle version : <Text style={{ fontWeight: "800" }}>{upd.update.tag}</Text> ({formatBytes(upd.update.size)})
          </Text>
          <Pressable style={[styles.btn, { backgroundColor: palette.accent, marginTop: 10 }]} onPress={onDownloadAndInstall}>
            <Text style={[styles.btnText, { color: "#14121F" }]}>Télécharger et installer {upd.update.tag}</Text>
          </Pressable>
        </>
      )}
      {upd.kind === "downloading" && (
        <View style={{ marginTop: 10 }}>
          <Text style={[styles.p, { color: palette.text }]}>
            📥 {upd.stats.percent} % · {formatSpeed(upd.stats.speedBytesPerSec)}
            {upd.stats.etaSec !== null ? ` · ${formatEta(upd.stats.etaSec)}` : ""}
          </Text>
          <View style={[styles.progressBar, { backgroundColor: palette.surfaceAlt }]}>
            <View style={{ width: `${upd.stats.percent}%`, height: 8, borderRadius: 4, backgroundColor: palette.primary }} />
          </View>
        </View>
      )}
      {upd.kind === "installing" && (
        <View style={{ marginTop: 10 }}>
          <Text style={[styles.p, { color: palette.text }]}>
            {upd.progress.status === "writing"
              ? `Préparation… ${Math.round(upd.progress.progress * 100)} %`
              : upd.progress.status === "success"
              ? "✅ Installée !"
              : upd.progress.status === "pending_user_action"
              ? "Validation requise dans l'installateur…"
              : upd.progress.status.startsWith("failure") || upd.progress.status === "aborted" || upd.progress.status === "blocked"
              ? `Échec (${upd.progress.message || upd.progress.status})`
              : `📲 Installation… ${Math.round(upd.progress.progress * 100)} %`}
          </Text>
          <View style={[styles.progressBar, { backgroundColor: palette.surfaceAlt }]}>
            <View style={{ width: `${Math.round(upd.progress.progress * 100)}%`, height: 8, borderRadius: 4, backgroundColor: upd.progress.status === "success" ? palette.success : palette.accent }} />
          </View>
        </View>
      )}
      {upd.kind === "done" && (
        <Text style={[styles.p, { color: palette.success, marginTop: 10 }]}>
          ✅ {upd.update.tag} installée. APK téléchargée supprimée ({formatBytes(upd.freedBytes)} libérés).
        </Text>
      )}
      {upd.kind === "error" && (
        <>
          <Text style={[styles.p, { color: palette.danger, marginTop: 10 }]}>{upd.message}</Text>
          <Pressable style={[styles.btn, { backgroundColor: palette.surfaceAlt, marginTop: 8 }]} onPress={onCheck}>
            <Text style={[styles.btnText, { color: palette.text }]}>Réessayer</Text>
          </Pressable>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderWidth: 1, borderRadius: 16, padding: 16 },
  label: { fontSize: 12, textTransform: "uppercase", letterSpacing: 1 },
  version: { fontSize: 22, fontWeight: "800", marginTop: 2 },
  updateRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  btn: { borderRadius: 12, paddingVertical: 12, paddingHorizontal: 18, alignItems: "center" },
  btnText: { fontWeight: "700" },
  p: { fontSize: 14, lineHeight: 20 },
  rowCenter: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 12 },
  progressBar: { height: 8, borderRadius: 4, marginTop: 8, overflow: "hidden" },
});
