import { computeDownloadStats, formatSpeed, formatEta, formatBytes } from "../index";

describe("stats de téléchargement", () => {
  it("calcule pourcentage, vitesse et ETA", () => {
    // 10 Mo total, à t=2s on a 2 Mo, à t=4s on a 6 Mo => vitesse = 4Mo/2s = 2Mo/s
    const s = computeDownloadStats(6 * 1048576, 10 * 1048576, 4, 2 * 1048576, 2);
    expect(s.percent).toBe(60);
    expect(s.speedBytesPerSec).toBe(2 * 1048576);
    expect(s.etaSec).toBe(2); // 4 Mo restants à 2 Mo/s
  });

  it("borne le pourcentage à 100", () => {
    expect(computeDownloadStats(20, 10, 1, 0, 0).percent).toBe(100);
  });

  it("ETA null si vitesse trop faible", () => {
    const s = computeDownloadStats(100, 10 * 1048576, 10, 0, 0);
    expect(s.etaSec).toBeNull();
  });

  it("formate vitesse, ETA et octets", () => {
    expect(formatSpeed(2 * 1048576)).toBe("2.0 Mo/s");
    expect(formatSpeed(512 * 1024)).toBe("512 Ko/s");
    expect(formatEta(45)).toBe("reste ~45 s");
    expect(formatEta(125)).toBe("reste ~2 min 5 s");
    expect(formatBytes(77 * 1048576)).toBe("77.0 Mo");
  });
});
