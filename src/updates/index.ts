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
function updatesDir(): string {
  const base = FileSystem.cacheDirectory ?? FileSystem.documentDirectory ?? "file://cache/";
  return `${base}updates/`;
}
export const UPDATES_DIR = updatesDir();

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
    headers: {
      Accept: "application/vnd.github+json",
      "User-Agent": `Junto-App/${currentVersion}`, // requis par l'API GitHub
      "X-GitHub-Api-Version": "2022-11-28",
    },
  });
  if (!res.ok) {
    const body = (await res.text().catch(() => "")).slice(0, 200);
    throw new Error(`GitHub injoignable (HTTP ${res.status})${body ? `: ${body}` : ""}`);
  }
  const releases = (await res.json()) as GitHubRelease[];
  return pickLatestUpdate(releases.filter((r) => Array.isArray(r.assets)), currentVersion);
}

/** Résout la redirection GitHub (302) pour obtenir l'URL de téléchargement directe. */
export async function resolveDownloadUrl(apkUrl: string, fetchFn: typeof fetch = fetch): Promise<string> {
  const res = await fetchFn(apkUrl, { method: "HEAD", redirect: "follow" });
  return res.url || apkUrl;
}

/** Stats de téléchargement calculées entre deux callbacks (pur, testable). */
export interface DownloadStats {
  percent: number;
  speedBytesPerSec: number;
  etaSec: number | null;
}

export function computeDownloadStats(
  written: number,
  total: number,
  elapsedSec: number,
  prevWritten: number,
  prevElapsedSec: number
): DownloadStats {
  const percent = total > 0 ? Math.min(100, Math.round((written / total) * 100)) : 0;
  const dBytes = written - prevWritten;
  const dSec = Math.max(0.05, elapsedSec - prevElapsedSec);
  const speed = dBytes / dSec;
  const remaining = total - written;
  const etaSec = speed > 1024 ? Math.round(remaining / speed) : null;
  return { percent, speedBytesPerSec: Math.round(speed), etaSec };
}

export function formatSpeed(bytesPerSec: number): string {
  if (bytesPerSec >= 1048576) return `${(bytesPerSec / 1048576).toFixed(1)} Mo/s`;
  if (bytesPerSec >= 1024) return `${(bytesPerSec / 1024).toFixed(0)} Ko/s`;
  return `${bytesPerSec} o/s`;
}

export function formatEta(sec: number | null): string {
  if (sec === null) return "";
  if (sec < 60) return `reste ~${sec} s`;
  return `reste ~${Math.floor(sec / 60)} min ${sec % 60} s`;
}

export function formatBytes(n: number): string {
  if (n >= 1048576) return `${(n / 1048576).toFixed(1)} Mo`;
  if (n >= 1024) return `${(n / 1024).toFixed(0)} Ko`;
  return `${n} o`;
}

/** Télécharge l'APK en reprenant si interrompu. Rapporte pourcentage + vitesse + ETA. */
export async function downloadUpdate(
  update: UpdateInfo,
  onProgress?: (stats: DownloadStats) => void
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
  const start = Date.now();
  let prevWritten = 0;
  let prevElapsed = 0;
  const total = update.size > 0 ? update.size : 0;
  // GitHub redirige (302) vers un CDN : on résout d'abord l'URL finale pour
  // télécharger directement dessus (plus fiable qu'une redirection en cours).
  let url = update.apkUrl;
  try {
    url = await resolveDownloadUrl(update.apkUrl);
  } catch {
    url = update.apkUrl; // si le HEAD échoue, on tente l'URL d'origine
  }
  const resumable = FileSystem.createDownloadResumable(
    url,
    dest,
    { headers: { "User-Agent": "Junto-App" } },
    (p) => {
      const elapsed = (Date.now() - start) / 1000;
      const written = p.totalBytesWritten;
      const expected = p.totalBytesExpectedToWrite || total;
      const stats = computeDownloadStats(written, expected, elapsed, prevWritten, prevElapsed);
      prevWritten = written;
      prevElapsed = elapsed;
      onProgress?.(stats);
    }
  );
  const result = await resumable.downloadAsync();
  if (!result || !result.uri || result.status !== 200) {
    throw new Error(`Téléchargement échoué (HTTP ${result?.status ?? "inconnu"})`);
  }
  // vérifie que le fichier fait bien la taille annoncée
  const info = await FileSystem.getInfoAsync(result.uri);
  if (info.exists && total > 0 && info.size !== undefined && Math.abs(info.size - total) > 1024 * 1024) {
    throw new Error(`APK incomplète (${formatBytes(info.size)} / ${formatBytes(total)})`);
  }
  return result.uri;
}

/** Lance l'installation via le module natif (FileProvider + installateur système). */
export async function installApk(fileUri: string): Promise<boolean> {
  const mod = require("expo-modules-core").requireNativeModule("ExpoJuntoApkInstaller");
  if (!mod) throw new Error("Module natif installateur indisponible (build native requise)");
  const path = fileUri.replace(/^file:\/\//, "");
  return (await mod.installApk(path)) as boolean;
}

export interface InstallProgress {
  sessionId: number;
  status: string;
  progress: number; // 0..1
  message: string;
}

/**
 * Installation avec pourcentage réel (PackageInstaller.Session côté natif).
 * onProgress reçoit { status: "writing" | "installing" | "pending_user_action" | "success" | "failure"..., progress }.
 * Renvoie une fonction de désabonnement.
 */
export async function installApkWithProgress(
  fileUri: string,
  onProgress: (p: InstallProgress) => void
): Promise<() => void> {
  const core = require("expo-modules-core");
  const mod = core.requireNativeModule("ExpoJuntoApkInstaller");
  if (!mod) throw new Error("Module natif installateur indisponible (build native requise)");
  const sub = mod.addListener("onInstallProgress", (e: InstallProgress) => {
    const status = e.status === "writing" || e.status === "installing" ? e.status : e.status;
    onProgress({ ...e, status });
  });
  const path = fileUri.replace(/^file:\/\//, "");
  // le natif rapporte d'abord "writing" (copie) puis le statut système ; on mappe en "installing"
  void mod.installApkWithProgress(path).catch((e: Error) => onProgress({ sessionId: -1, status: "failure", progress: 0, message: String(e) }));
  return () => sub.remove();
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
