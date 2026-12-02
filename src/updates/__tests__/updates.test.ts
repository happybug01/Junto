import { compareVersions, pickLatestUpdate, parseVersion, GitHubRelease } from "../index";

describe("compareVersions", () => {
  it("parse et compare des versions semver", () => {
    expect(parseVersion("v0.1.2")).toEqual([0, 1, 2]);
    expect(compareVersions("0.1.2", "0.1.10")).toBeLessThan(0);
    expect(compareVersions("v1.0.0", "1.0.0")).toBe(0);
    expect(compareVersions("0.2.0", "0.1.9")).toBeGreaterThan(0);
  });
});

describe("pickLatestUpdate", () => {
  const rel = (tag: string, apk?: string): GitHubRelease => ({
    tag_name: tag,
    name: tag,
    prerelease: true,
    body: "",
    assets: apk ? [{ name: apk, size: 1000, browser_download_url: `https://x/${apk}` }] : [],
  });

  it("retourne null si aucune version plus récente", () => {
    expect(pickLatestUpdate([rel("v0.1.0", "a.apk"), rel("v0.0.9", "b.apk")], "0.1.0")).toBeNull();
  });

  it("choisit la plus récente avec un asset APK parmi plusieurs", () => {
    const releases = [rel("v0.1.1", "j-v0.1.1.apk"), rel("v0.2.0", "j-v0.2.0.apk"), rel("v0.1.5"), rel("v0.3.0", "j-v0.3.0.apk")];
    const best = pickLatestUpdate(releases, "0.1.0");
    expect(best?.tag).toBe("v0.3.0");
    expect(best?.apkUrl).toBe("https://x/j-v0.3.0.apk");
  });

  it("ignore les releases sans asset APK", () => {
    const best = pickLatestUpdate([rel("v9.9.9"), rel("v0.2.0", "j.apk")], "0.1.0");
    expect(best?.tag).toBe("v0.2.0");
  });
});

import { checkForUpdate } from "../index";

describe("checkForUpdate (fetch mocké)", () => {
  it("trouve la dernière release supérieure à la version actuelle", async () => {
    const fetchMock = (async () => ({
      ok: true,
      status: 200,
      json: async () => [
        { tag_name: "v0.2.1", name: "v0.2.1", prerelease: true, assets: [{ name: "a.apk", size: 100, browser_download_url: "https://x/a.apk" }] },
        { tag_name: "v0.1.0", name: "v0.1.0", prerelease: true, assets: [{ name: "b.apk", size: 100, browser_download_url: "https://x/b.apk" }] },
      ],
      text: async () => "",
    })) as unknown as typeof fetch;
    const u = await checkForUpdate("0.1.6", fetchMock);
    expect(u?.tag).toBe("v0.2.1");
  });

  it("renvoie null si déjà à jour", async () => {
    const fetchMock = (async () => ({
      ok: true, status: 200,
      json: async () => [{ tag_name: "v0.2.1", prerelease: true, assets: [{ name: "a.apk", size: 1, browser_download_url: "u" }] }],
      text: async () => "",
    })) as unknown as typeof fetch;
    expect(await checkForUpdate("0.2.1", fetchMock)).toBeNull();
  });

  it("erreur claire si GitHub refuse (403)", async () => {
    const fetchMock = (async () => ({
      ok: false, status: 403,
      json: async () => ({}),
      text: async () => "API rate limit exceeded",
    })) as unknown as typeof fetch;
    await expect(checkForUpdate("0.1.0", fetchMock)).rejects.toThrow("HTTP 403");
  });
});
