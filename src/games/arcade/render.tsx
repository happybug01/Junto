/**
 * Rendu des jeux arcade avec des primitives React Native (View) :
 * zéro dépendance native lourde, fiable en APK, coordonnées logiques
 * projetées à l'échelle. Le runner 3D utilise une vraie projection
 * perspective (caméra fixe) rendue en 2D.
 */
import React from "react";
import { View, Text, StyleSheet } from "react-native";
import type { ArcadeState, PongState, SnakeState, BomberState, Runner3DState } from "./logic";
import type { ShooterState, BreakoutState, FlappyState, DodgerState, WhackState, StackerState, ArcadeState2 } from "./logic2";
import type { Racer3DState, Simon2DState, MinesState, ArcadeState3 } from "./logic3";
import { PONG_W, PONG_H, SNAKE_COLS, SNAKE_ROWS, BOMB_COLS, BOMB_ROWS } from "./logic";
import { SHOOT_W, SHOOT_H, BRK_W, BRK_H, FLP_W, FLP_H, DOD_W, DOD_H, WHACK_COLS, WHACK_ROWS, STK_COLS, STK_ROWS } from "./logic2";

export const ARCADE_W = 360;
export const ARCADE_H = 480;

export function ArcadeView({ state }: { state: ArcadeState | ArcadeState2 | ArcadeState3 }) {
  switch (state.kind) {
    case "pong": return <PongView s={state as PongState} />;
    case "snake": return <SnakeView s={state as SnakeState} />;
    case "bomber": return <BomberView s={state as BomberState} />;
    case "runner3d": return <Runner3DView s={state as Runner3DState} />;
    case "shooter": return <ShooterView s={state as ShooterState} />;
    case "breakout": return <BreakoutView s={state as BreakoutState} />;
    case "flappy": return <FlappyView s={state as FlappyState} />;
    case "dodger": return <DodgerView s={state as DodgerState} />;
    case "whack": return <WhackView s={state as WhackState} />;
    case "stacker": return <StackerView s={state as StackerState} />;
    case "racer3d": return <Racer3DView s={state as Racer3DState} />;
    case "simon2d": return <Simon2DView s={state as Simon2DState} />;
    case "mines": return <MinesView s={state as MinesState} />;
  }
}

const box = StyleSheet.absoluteFillObject;

function PongView({ s }: { s: PongState }) {
  const sx = ARCADE_W / PONG_W, sy = ARCADE_H / PONG_H;
  const ids = Object.keys(s.paddles);
  return (
    <View style={[box, { backgroundColor: "#14121F" }]}>
      <View style={{ position: "absolute", left: ARCADE_W / 2 - 1, top: 0, width: 2, height: ARCADE_H, backgroundColor: "#3a3560" }} />
      {ids.map((id) => {
        const p = s.paddles[id];
        return (
          <View
            key={id}
            style={{
              position: "absolute",
              left: p.x * sx,
              top: p.y * sy,
              width: Math.max(4, p.w * sx),
              height: p.h * sy,
              backgroundColor: id === ids[0] ? "#00CEC9" : "#FF7675",
              borderRadius: 3,
            }}
          />
        );
      })}
      <View
        style={{
          position: "absolute",
          left: s.ball.x * sx - 5,
          top: s.ball.y * sy - 5,
          width: 10,
          height: 10,
          borderRadius: 5,
          backgroundColor: "#FDCB6E",
        }}
      />
      <Text style={{ position: "absolute", left: ARCADE_W / 2 - 30, top: 6, color: "#fff", fontWeight: "800" }}>
        {s.scores[ids[0]] ?? 0} : {s.scores[ids[1]] ?? 0}
      </Text>
    </View>
  );
}

function SnakeView({ s }: { s: SnakeState }) {
  const cw = ARCADE_W / s.cols, ch = ARCADE_H / s.rows;
  return (
    <View style={[box, { backgroundColor: "#0f0d1a" }]}>
      {s.food.map((f, i) => (
        <View key={i} style={{ position: "absolute", left: f.x * cw + cw * 0.25, top: f.y * ch + ch * 0.25, width: cw * 0.5, height: ch * 0.5, borderRadius: cw * 0.25, backgroundColor: "#E17055" }} />
      ))}
      {Object.entries(s.snakes).map(([id, sn], idx) =>
        sn.body.map((seg, i) => (
          <View
            key={`${id}-${i}`}
            style={{
              position: "absolute",
              left: seg.x * cw,
              top: seg.y * ch,
              width: cw,
              height: ch,
              backgroundColor: sn.alive ? (i === 0 ? "#00B894" : "#55EFC4") : "#444",
            }}
          />
        ))
      )}
    </View>
  );
}

function BomberView({ s }: { s: BomberState }) {
  const cw = ARCADE_W / BOMB_COLS, ch = ARCADE_H / BOMB_ROWS;
  return (
    <View style={[box, { backgroundColor: "#1e1a2e" }]}>
      {s.grid.map((row, y) =>
        row.map((c, x) =>
          c === 0 ? null : (
            <View
              key={`${x}-${y}`}
              style={{
                position: "absolute",
                left: x * cw,
                top: y * ch,
                width: cw,
                height: ch,
                backgroundColor: c === 1 ? "#4a4468" : "#8B6F47",
                margin: c === 2 ? 2 : 0,
              }}
            />
          )
        )
      )}
      {s.powerups.map((p, i) => (
        <View key={i} style={{ position: "absolute", left: (p.x + 0.2) * cw, top: (p.y + 0.2) * ch, width: cw * 0.6, height: ch * 0.6, borderRadius: cw * 0.3, backgroundColor: p.kind === "range" ? "#FDCB6E" : "#74B9FF" }} />
      ))}
      {s.bombs.map((b, i) => (
        <View key={i} style={{ position: "absolute", left: (b.x + 0.15) * cw, top: (b.y + 0.15) * ch, width: cw * 0.7, height: ch * 0.7, borderRadius: cw * 0.35, backgroundColor: "#2d3436" }} />
      ))}
      {s.explosions.map((e, i) => (
        <View key={i} style={{ position: "absolute", left: e.x * cw, top: e.y * ch, width: cw, height: ch, backgroundColor: "#E17055" }} />
      ))}
      {Object.entries(s.players).map(([id, p], idx) =>
        p.alive ? (
          <View key={id} style={{ position: "absolute", left: (p.x + 0.1) * cw, top: (p.y + 0.1) * ch, width: cw * 0.8, height: ch * 0.8, borderRadius: cw * 0.4, backgroundColor: idx === 0 ? "#00CEC9" : "#FF7675" }} />
        ) : null
      )}
    </View>
  );
}

/** Runner 3D : projection perspective (fov / distance), caméra sur le joueur. */
function Runner3DView({ s }: { s: Runner3DState }) {
  const horizon = ARCADE_H * 0.35;
  const fov = 220;
  const proj = (lane: number, z: number) => {
    const dz = Math.max(20, z - s.z);
    const scale = Math.min(3, fov / dz);
    return { x: ARCADE_W / 2 + lane * 70 * scale, y: horizon + (ARCADE_H - horizon) * Math.min(1, scale * 0.9), size: Math.min(90, 34 * scale) };
  };
  const p = proj(s.lane, s.z + 10);
  const lines = [-1.5, -0.5, 0.5, 1.5].map((lane) => ({ far: proj(lane, s.z + 500), near: proj(lane, s.z + 8) }));
  return (
    <View style={[box, { backgroundColor: "#0b0a14" }]}>
      <View style={{ position: "absolute", left: 0, top: horizon, width: ARCADE_W, height: ARCADE_H - horizon, backgroundColor: "#191627" }} />
      {lines.map((l, i) => (
        <View
          key={i}
          style={{
            position: "absolute",
            left: Math.min(l.far.x, l.near.x),
            top: l.far.y,
            width: Math.max(1, Math.abs(l.near.x - l.far.x)),
            height: Math.max(1, l.near.y - l.far.y),
            backgroundColor: "#3a3560",
            transform: [{ skewX: "0deg" }],
            opacity: 0.9,
          }}
        />
      ))}
      {s.obstacles.map((o, i) => {
        const q = proj(o.lane, o.z);
        return <View key={i} style={{ position: "absolute", left: q.x - q.size / 2, top: q.y - q.size / 2, width: q.size, height: q.size, backgroundColor: "#FF7675", borderRadius: 4 }} />;
      })}
      <View style={{ position: "absolute", left: p.x - 16, top: p.y - 16, width: 32, height: 32, backgroundColor: "#00CEC9", borderRadius: 6 }} />
      <Text style={{ position: "absolute", left: 10, top: 6, color: "#fff", fontWeight: "800" }}>Score : {s.score}</Text>
    </View>
  );
}

// ---------------- nouveaux jeux 2D ----------------
function ShooterView({ s }: { s: ShooterState }) {
  const sx = ARCADE_W / SHOOT_W, sy = ARCADE_H / SHOOT_H;
  return (
    <View style={[box, { backgroundColor: "#0b0a14" }]}>
      {s.enemies.map((e, i) => (
        <View key={i} style={{ position: "absolute", left: e.x * sx - 10, top: e.y * sy - 8, width: 20, height: 16, backgroundColor: "#FF7675", borderRadius: 4 }} />
      ))}
      {s.bullets.map((b, i) => (
        <View key={i} style={{ position: "absolute", left: b.x * sx - 2, top: b.y * sy - 6, width: 4, height: 12, backgroundColor: "#FDCB6E" }} />
      ))}
      <View style={{ position: "absolute", left: s.x * sx - s.w / 2, top: s.y * sy - s.h / 2, width: s.w, height: s.h, backgroundColor: "#00CEC9", borderRadius: 6 }} />
      <Text style={{ position: "absolute", left: 8, top: 6, color: "#fff", fontWeight: "800" }}>Score {s.score} · ❤ {s.lives}</Text>
    </View>
  );
}

function BreakoutView({ s }: { s: BreakoutState }) {
  const sx = ARCADE_W / BRK_W, sy = ARCADE_H / BRK_H;
  return (
    <View style={[box, { backgroundColor: "#101c10" }]}>
      {s.bricks.filter((b) => b.alive).map((b, i) => (
        <View key={i} style={{ position: "absolute", left: b.x * sx, top: b.y * sy, width: b.w * sx, height: b.h * sy, backgroundColor: b.hp > 1 ? "#E17055" : "#55EFC4" }} />
      ))}
      <View style={{ position: "absolute", left: (s.paddleX - s.paddleW / 2) * sx, top: (BRK_H - 22) * sy, width: s.paddleW * sx, height: 10, backgroundColor: "#00CEC9", borderRadius: 4 }} />
      <View style={{ position: "absolute", left: s.ball.x * sx - 4, top: s.ball.y * sy - 4, width: 8, height: 8, borderRadius: 4, backgroundColor: "#FDCB6E" }} />
      <Text style={{ position: "absolute", left: 8, top: 6, color: "#fff", fontWeight: "800" }}>Score {s.score} · ❤ {s.lives}</Text>
    </View>
  );
}

function FlappyView({ s }: { s: FlappyState }) {
  const sx = ARCADE_W / FLP_W, sy = ARCADE_H / FLP_H;
  return (
    <View style={[box, { backgroundColor: "#0d1b2a" }]}>
      {s.pipes.map((p, i) => (
        <React.Fragment key={i}>
          <View style={{ position: "absolute", left: p.x * sx, top: 0, width: 40 * sx, height: (p.gapY - p.gapH / 2) * sy, backgroundColor: "#55EFC4" }} />
          <View style={{ position: "absolute", left: p.x * sx, top: (p.gapY + p.gapH / 2) * sy, width: 40 * sx, height: (FLP_H - p.gapY - p.gapH / 2) * sy, backgroundColor: "#55EFC4" }} />
        </React.Fragment>
      ))}
      <View style={{ position: "absolute", left: s.x * sx - 10, top: s.birdY * sy - 10, width: 20, height: 20, borderRadius: 10, backgroundColor: "#FDCB6E" }} />
      <Text style={{ position: "absolute", left: 8, top: 6, color: "#fff", fontWeight: "800" }}>Score {s.score}</Text>
    </View>
  );
}

function DodgerView({ s }: { s: DodgerState }) {
  const sx = ARCADE_W / DOD_W, sy = ARCADE_H / DOD_H;
  return (
    <View style={[box, { backgroundColor: "#1a0b1e" }]}>
      {s.projectiles.map((p, i) => (
        <View key={i} style={{ position: "absolute", left: p.x * sx - p.r, top: p.y * sy - p.r, width: p.r * 2, height: p.r * 2, borderRadius: p.r, backgroundColor: "#FF7675" }} />
      ))}
      <View style={{ position: "absolute", left: s.x * sx - 10, top: s.y * sy - 10, width: 20, height: 20, borderRadius: 10, backgroundColor: "#00CEC9" }} />
      <Text style={{ position: "absolute", left: 8, top: 6, color: "#fff", fontWeight: "800" }}>Temps {s.time.toFixed(1)}s · {s.score}</Text>
    </View>
  );
}

function WhackView({ s }: { s: WhackState }) {
  const cw = ARCADE_W / WHACK_COLS, ch = ARCADE_H / WHACK_ROWS;
  const now = Date.now();
  return (
    <View style={[box, { backgroundColor: "#2d1e0f", flexDirection: "row", flexWrap: "wrap" }]}>
      {s.holes.map((h, i) => (
        <View key={i} style={{ width: cw, height: ch, borderWidth: 2, borderColor: "#1a120a", alignItems: "center", justifyContent: "center", backgroundColor: "#3d2a15" }}>
          {h.up && now < h.until && <View style={{ width: cw * 0.5, height: cw * 0.5, borderRadius: cw * 0.25, backgroundColor: "#E17055" }} />}
        </View>
      ))}
      <Text style={{ position: "absolute", left: 8, top: 6, color: "#fff", fontWeight: "800" }}>Score {s.score} · {Math.ceil(s.timeLeft)}s</Text>
    </View>
  );
}

function StackerView({ s }: { s: StackerState }) {
  const cw = ARCADE_W / STK_COLS, ch = ARCADE_H / STK_ROWS;
  return (
    <View style={[box, { backgroundColor: "#0f0d1a" }]}>
      {s.grid.map((row, y) =>
        row.map((v, x) =>
          v ? <View key={`${x}-${y}`} style={{ position: "absolute", left: x * cw, top: y * ch, width: cw - 1, height: ch - 1, backgroundColor: "#74B9FF" }} /> : null
        )
      )}
      {s.piece && s.piece.shape.map((row, r) =>
        row.map((v, c) =>
          v ? <View key={`p-${r}-${c}`} style={{ position: "absolute", left: (s.piece!.x + c) * cw, top: (s.piece!.y + r) * ch, width: cw - 1, height: ch - 1, backgroundColor: "#FDCB6E" }} /> : null
        )
      )}
      <Text style={{ position: "absolute", left: 8, top: 6, color: "#fff", fontWeight: "800" }}>Score {s.score}</Text>
    </View>
  );
}

// ---------------- archétypes 3 ----------------
const RACER_W = 360, RACER_H = 480;
function Racer3DView({ s }: { s: Racer3DState }) {
  const horizon = ARCADE_H * 0.32;
  const fov = 240;
  const proj = (lane: number, z: number, size: number) => {
    const dz = Math.max(15, z - s.z);
    const scale = Math.min(2.6, fov / dz);
    return { x: ARCADE_W / 2 + lane * 74 * scale, y: horizon + (ARCADE_H - horizon) * Math.min(1, scale * 0.85), size: size * scale };
  };
  const me = proj(s.lane, s.z + 12, 30);
  const lines = [-1.5, -0.5, 0.5, 1.5].map((lane) => ({ far: proj(lane, s.z + 520, 0), near: proj(lane, s.z + 6, 0) }));
  return (
    <View style={[box, { backgroundColor: "#0d1420" }]}>
      <View style={{ position: "absolute", left: 0, top: horizon, width: ARCADE_W, height: ARCADE_H - horizon, backgroundColor: "#1c2733" }} />
      {lines.map((l, i) => (
        <View key={i} style={{ position: "absolute", left: Math.min(l.far.x, l.near.x), top: l.far.y, width: Math.max(2, Math.abs(l.near.x - l.far.x)), height: Math.max(2, l.near.y - l.far.y), backgroundColor: "#3d4a5a" }} />
      ))}
      {s.cars.map((c, i) => {
        const q = proj(c.lane, c.z, 34);
        return <View key={i} style={{ position: "absolute", left: q.x - q.size / 2, top: q.y - q.size / 2, width: q.size, height: q.size * 0.6, backgroundColor: "#FF7675", borderRadius: 6 }} />;
      })}
      <View style={{ position: "absolute", left: me.x - me.size / 2, top: me.y - me.size / 2, width: me.size, height: me.size * 0.6, backgroundColor: s.nitro > 20 ? "#FDCB6E" : "#00CEC9", borderRadius: 6 }} />
      <Text style={{ position: "absolute", left: 8, top: 6, color: "#fff", fontWeight: "800" }}>Score {s.score} · ⚡{Math.floor(s.nitro)}</Text>
    </View>
  );
}

const PAD_COLORS = ["#FF7675", "#55EFC4", "#FDCB6E", "#74B9FF"];
function Simon2DView({ s }: { s: Simon2DState }) {
  const now = Date.now();
  const active = s.phase === "show" && now < s.showUntil ? s.sequence[s.showIdx] : -1;
  return (
    <View style={[box, { backgroundColor: "#14121F", flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "center" }]}>
      {PAD_COLORS.map((c, i) => (
        <View key={i} style={{ width: ARCADE_W / 2 - 12, height: ARCADE_H / 2 - 12, margin: 6, borderRadius: 16, backgroundColor: c, opacity: active === i ? 1 : 0.25 }} />
      ))}
      <Text style={{ position: "absolute", left: 8, top: 6, color: "#fff", fontWeight: "800" }}>Niveau {s.score} · {s.sequence.length} à reproduire</Text>
    </View>
  );
}

function MinesView({ s }: { s: MinesState }) {
  const cw = ARCADE_W / s.cols, ch = ARCADE_H / s.rows;
  return (
    <View style={[box, { backgroundColor: "#1e1a2e", flexDirection: "row", flexWrap: "wrap" }]}>
      {s.grid.map((row, y) =>
        row.map((v, x) => {
          const rev = s.revealed[y][x];
          return (
            <View key={`${x}-${y}`} style={{ width: cw, height: ch, borderWidth: 1, borderColor: "#3a3560", backgroundColor: rev ? "#2c2850" : "#4a4468", alignItems: "center", justifyContent: "center" }}>
              {rev && v === -1 && <Text style={{ fontSize: 18 }}>💣</Text>}
              {rev && v > 0 && <Text style={{ color: "#fff", fontWeight: "800" }}>{v}</Text>}
            </View>
          );
        })
      )}
      <Text style={{ position: "absolute", left: 8, top: 6, color: "#fff", fontWeight: "800" }}>🚩 {s.mines} mines · {s.revealedCount} révélées</Text>
    </View>
  );
}
