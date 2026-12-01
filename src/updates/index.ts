/**
 * Mise à jour in-app de Junto.
 *
 * - checkForUpdate interroge l'API GitHub des releases du dépôt et compare
 *   les versions (semver simple).
 * - downloadUpdate télécharge l'APK dans le cache de l'app (re prenant).
 * - installApk lance l'installateur système via le module natif (FileProvider).
 * - cleanupOldDownloads supprime les APK téléchargées devenues inutiles :
 *   appelé au démarrage de l'app et après lancement de l'installation, pour
 *   ne pas laisser traîner d'anciennes versions sur le stockage.
 */
// API legacy (cacheDirectory, createDownloadResumable...) — stable et synchrone avec notre usage.
import * as FileSystem from "expo-file-system/legacy";
import Constants from "expo-constants";

export const GITHUB_REPO = "happybug01/Junto";
export const UPDATES_DIR = `${FileSystem.cacheDirectory ?? "file://cache/"}updates/`;

export interface UpdateInfo {
  tag: string;
  version: string;
  name: string;
  apkUrl: string;
  size: number;
  prerelease: boolean;
  body: string;
}

/** Compare deux versions "x.y.z" (préfixe v toléré). Renvoie >0 si a>b. */
export function compareVersions(a: string, b: string): number {
  const pa = parseVersion(a);
  const pb = parseVersion(b);
  for (let i = 0; i < 3; i++) {
    if (pa[i] !== pb[i]) return pa[i] - pb[i];
  }
  return 0;
}

export function parseVersion(v: string): [number, number, number] {
  const m = v.trim().replace(/^v/i, "").split(".");
  return [Number(m[0] ?? 0) || 0, Number(m[1] ?? 0) || 0, Number(m[2] ?? 0) || 0];
}

export interface GitHubRelease {
  tag_name: string;
  name?: string;
  prerelease: boolean;
  body?: string;
  assets: { name: string; size: number; browser_download_url: string }[];
}

/** Choisit la meilleure release : tag le plus récent strictement supérieur à current. */
export function pickLatestUpdate(releases: GitHubRelease[], currentVersion: string): UpdateInfo | null {
  let best: UpdateInfo | null = null;
  for (const r of releases) {
    if (compareVersions(r.tag_name, currentVersion) <= 0) continue;
    if (best && compareVersions(r.tag_name, best.tag) <= 0) continue;
    const apk = r.assets.find((a) => a.name.endsWith(".apk"));
    if (!apk) continue;
    best = {
      tag: r.tag_name,
      version: r.tag_name.replace(/^v/i, ""),
      name: r.name ?? r.tag_name,
      apkUrl: apk.browser_download_url,
      size: apk.size,
      prerelease: r.prerelease,
      body: r.body ?? "",
    };
  }
  return best;
}

export async function checkForUpdate(
  currentVersion = Constants.expoConfig?.version ?? "0.1.0",
  fetchFn: typeof fetch = fetch
): Promise<UpdateInfo | null> {
  const url = `https://api.github.com/repos/${GITHUB_REPO}/releases?per_page=20`;
  const res = await fetchFn(url, {
    headers: { Accept: "application/vnd.github+json" },
  });
  if (!res.ok) throw new Error(`GitHub releases: HTTP ${res.status}`);
  const releases = (await res.json()) as GitHubRelease[];
  return pickLatestUpdate(releases.filter((r) => Array.isArray(r.assets)), currentVersion);
}

/** Télécharge l'APK en reprenant si interrompu. Renvoie le chemin du fichier. */
export async function downloadUpdate(
  update: UpdateInfo,
  onProgress?: (percent: number) => void
): Promise<string> {
  await FileSystem.makeDirectoryAsync(UPDATES_DIR, { intermediates: true }).catch(() => {});
  const dest = `${UPDATES_DIR}junto-${update.version}.apk`;
  // supprime un éventuel téléchargement partiel d'une autre version
  const existing = await FileSystem.readDirectoryAsync(UPDATES_DIR).catch(() => [] as string[]);
  for (const f of existing) {
    if (f !== `junto-${update.version}.apk`) {
      await FileSystem.deleteAsync(`${UPDATES_DIR}${f}`, { idempotent: true }).catch(() => {});
    }
  }
  const resumable = FileSystem.createDownloadResumable(
    update.apkUrl,
    dest,
    {},
    (p) => onProgress?.(Math.round((p.totalBytesWritten / (p.totalBytesExpectedToWrite || update.size)) * 100))
  );
  const result = await resumable.downloadAsync();
  if (!result || !result.uri) throw new Error("Téléchargement interrompu");
  return result.uri;
}

/** Lance l'installation via le module natif (FileProvider + installateur système). */
export async function installApk(fileUri: string): Promise<boolean> {
  const mod = require("expo-modules-core").requireNativeModule("ExpoJuntoApkInstaller");
  if (!mod) throw new Error("Module natif installateur indisponible (build native requise)");
  const path = fileUri.replace(/^file:\/\//, "");
  return (await mod.installApk(path)) as boolean;
}

export async function canInstallPackages(): Promise<boolean> {
  const mod = require("expo-modules-core").requireNativeModule("ExpoJuntoApkInstaller");
  if (!mod) return false;
  return (await mod.canInstallPackages()) as boolean;
}

export async function openInstallSettings(): Promise<boolean> {
  const mod = require("expo-modules-core").requireNativeModule("ExpoJuntoApkInstaller");
  if (!mod) return false;
  return (await mod.openInstallSettings()) as boolean;
}

/**
 * Supprime les APK de mise à jour téléchargées (devenues inutiles une fois la
 * nouvelle version installée, ou au démarrage). Libère l'espace disque.
 */
export async function cleanupOldDownloads(): Promise<number> {
  try {
    const files = await FileSystem.readDirectoryAsync(UPDATES_DIR);
    let freed = 0;
    for (const f of files) {
      const info = await FileSystem.getInfoAsync(`${UPDATES_DIR}${f}`);
      await FileSystem.deleteAsync(`${UPDATES_DIR}${f}`, { idempotent: true });
      freed += info.exists ? (info.size ?? 0) : 0;
    }
    return freed;
  } catch {
    return 0;
  }
}
