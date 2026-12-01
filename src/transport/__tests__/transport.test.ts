import { Lobby } from "../lobby";
import { makeEnvelope, parseEnvelope, serialize, PROTOCOL_VERSION, REACTIONS } from "../types";

describe("protocole de transport", () => {
  const lobbies: Lobby[] = [];
  afterEach(() => {
    for (const l of lobbies.splice(0)) l.reset();
  });
  const newLobby = (id: string) => {
    const l = new Lobby(id);
    lobbies.push(l);
    return l;
  };
  it("sérialise/parse avec version et borne de taille", () => {
    const env = makeEnvelope("p1", "chat", { message: { id: "m1" } }, 1, "ABCD");
    const raw = serialize(env);
    const back = parseEnvelope(raw);
    expect(back.v).toBe(PROTOCOL_VERSION);
    expect(back.type).toBe("chat");
    expect(back.seq).toBe(1);
  });

  it("rejette une mauvaise version de protocole", () => {
    expect(() => parseEnvelope(JSON.stringify({ v: 99, type: "ping", from: "x", seq: 1, ts: 0, payload: {} }))).toThrow();
  });

  it("borne la taille des messages", () => {
    const big = makeEnvelope("p1", "chat", { data: "x".repeat(100 * 1024) }, 1);
    expect(() => serialize(big)).toThrow();
  });

  it("déduplique les envelopes par (from, seq)", () => {
    const lobby = newLobby("me");
    const seen: string[] = [];
    lobby.onMessage((e) => seen.push(e.type));
    const e1 = makeEnvelope("p2", "presence", {}, 1);
    const e2 = makeEnvelope("p2", "presence", {}, 1); // doublon
    const e3 = makeEnvelope("p2", "presence", {}, 2);
    lobby.handle(e1);
    lobby.handle(e2);
    lobby.handle(e3);
    expect(seen.filter((t) => t === "presence").length).toBe(2);
  });

  it("marque un joueur bot après perte de présence (replace_bot)", () => {
    const lobby = newLobby("me");
    lobby.room = { code: "ABCD", hostId: "me", players: [{ id: "p2", name: "P2", avatar: "🤖", role: "human", connected: true }] };
    const events: string[] = [];
    lobby.onMessage((e) => events.push(e.type));
    lobby.handle(makeEnvelope("server", "replace_bot", { playerId: "p2" }, 1));
    expect(lobby.room.players[0].role).toBe("bot");
    expect(events).toContain("replace_bot");
  });

  it("accepte une reprise de siège (rejoin)", () => {
    const lobby = newLobby("me");
    lobby.room = { code: "ABCD", hostId: "me", players: [{ id: "p2", name: "P2", avatar: "🤖", role: "bot", connected: false }] };
    lobby.handle(makeEnvelope("server", "rejoin", { playerId: "p2" }, 1));
    expect(lobby.room.players[0].role).toBe("human");
    expect(lobby.room.players[0].connected).toBe(true);
  });

  it("expose les 6 réactions emoji requises", () => {
    expect(REACTIONS).toEqual(["😀", "😂", "👍", "💀", "⚡", "🍕"]);
  });
});
