import type { GameView, TileKind } from "@mm/shared";

// Tile size in world units: width, height (face), depth (thickness)
export const TW = 1;
export const TH = 1.35;
export const TD = 0.8;

export type Vec3 = [number, number, number];

export interface Placement {
  key: string;
  /** null for tiles whose face we cannot see (opponent hands, the wall) */
  kind: TileKind | null;
  pos: Vec3;
  /** euler angles applied in YXZ order: [tilt, turn, 0] */
  rot: Vec3;
  scale: number;
  /** where a newly appearing tile animates in from */
  spawn?: Vec3;
  /** ms to wait before flying in (used for the deal) */
  delay?: number;
  /** your own hand tiles are interactive */
  handId?: number;
  /** last discard / kong tile / winning hand */
  glow?: boolean;
  /** same kind as the tile you're hovering: helps count what's been seen */
  mark?: boolean;
}

const FACE_UP = -Math.PI / 2;
const FACE_DOWN = Math.PI / 2;
const SEAT_ANGLE = [0, Math.PI / 2, Math.PI, -Math.PI / 2];

const HAND_Z = 10.4;
const OWN_SCALE = 1.15;
const MELD_Z = 8.7;
const MELD_SCALE = 0.82;
const FLOWER_SCALE = 0.62;
const WALL_Z = 7.4;
const WALL_SCALE = 0.72;
const DISCARD_SCALE = 0.8;
const PER_ROW = 6;

/** Position of `seat` relative to the viewer: 0 bottom, 1 right, 2 top, 3 left. */
export const relSeat = (seat: number, viewer: number) => (seat - viewer + 4) % 4;

/** Seat-local coordinates (player sitting at +z) to world coordinates. */
function toWorld(rel: number, [x, y, z]: Vec3): Vec3 {
  const a = SEAT_ANGLE[rel];
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [x * c + z * s, y, -x * s + z * c];
}

/**
 * Tiles lying on the table are turned to read upright for the viewer, whichever seat
 * they belong to. On the side seats that means each tile's long edge runs along the row.
 */
const flatW = (rel: number, scale: number) => (rel % 2 ? TH : TW) * scale;
const flatH = (rel: number, scale: number) => (rel % 2 ? TW : TH) * scale;

/** World position of a wall slot (0-143): 72 stacks of two, 18 stacks per side. */
function wallSlot(slot: number, dealer: number, viewer: number): { rel: number; pos: Vec3 } {
  const stack = slot >> 1;
  const top = slot % 2 === 0;
  const side = Math.floor(stack / 18);
  const i = stack % 18;
  const rel = relSeat((dealer + side) % 4, viewer);
  const local: Vec3 = [(8.5 - i) * TW * WALL_SCALE, TD * WALL_SCALE * (top ? 1.5 : 0.5), WALL_Z];
  return { rel, pos: toWorld(rel, local) };
}

export function layoutTable(
  g: GameView,
  viewer: number,
  ownSeat: number | null,
  selected: number | null,
  hovered: number | null,
  hints: boolean,
): Placement[] {
  const out: Placement[] = [];
  const ended = g.phase === "ended";
  const ownHand = ownSeat !== null ? (g.players[ownSeat].hand ?? []) : [];
  const focusId = hovered ?? selected;
  // with hints on, copies of the tile you're looking at light up around the table
  const focusKind = hints ? (ownHand.find((t) => t.id === focusId)?.k ?? null) : null;

  // Where the latest draw came out of the wall
  const drawSlot =
    g.lastDraw && g.lastAction?.type === "draw"
      ? g.lastDraw.back
        ? 143 - ((g.wallBack - 1) ^ 1)
        : g.wallFront - 1
      : null;
  const drawSpawn = (seat: number): Vec3 | undefined =>
    drawSlot !== null && g.lastDraw?.seat === seat ? wallSlot(drawSlot, g.dealer, viewer).pos : undefined;

  // At the start of a hand, every tile flies out of the wall in dealing order
  const dealFrom = (seat: number, i: number) => {
    const order = ((seat - g.dealer + 4) % 4) * 13 + i;
    return { spawn: wallSlot(order % 52, g.dealer, viewer).pos, delay: 200 + order * 22 };
  };

  /** A tile standing in a seat's frame (hands). */
  const stand = (rel: number, p: Omit<Placement, "pos" | "rot"> & { local: Vec3; tilt: number }) => {
    const { tilt, local, ...rest } = p;
    out.push({ ...rest, pos: toWorld(rel, local), rot: [tilt, SEAT_ANGLE[rel], 0] });
  };

  /** A tile lying on the table, reading upright for the viewer. */
  const lay = (rel: number, p: Omit<Placement, "pos" | "rot"> & { local: Vec3; faceDown?: boolean }) => {
    const { local, faceDown, ...rest } = p;
    out.push({
      ...rest,
      mark: !!focusKind && p.kind === focusKind && !faceDown,
      pos: toWorld(rel, local),
      rot: [faceDown ? FACE_DOWN : FACE_UP, 0, 0],
    });
  };

  g.players.forEach((p, seat) => {
    const rel = relSeat(seat, viewer);
    const handCenter = toWorld(rel, [0, 2.5, HAND_Z]);

    // ----- hand -----
    if (seat === ownSeat && p.hand) {
      const drawn = g.drawn !== null ? p.hand.find((t) => t.id === g.drawn) : undefined;
      const rest = p.hand.filter((t) => t !== drawn);
      const step = TW * OWN_SCALE * 1.02;
      const n = rest.length + (drawn ? 1 : 0);
      const x0 = -((n - 1) * step) / 2 - (drawn ? 0.2 : 0);
      const tiles = drawn ? [...rest, drawn] : rest;
      tiles.forEach((t, i) => {
        const lift = t.id === selected ? 0.32 : t.id === hovered ? 0.14 : 0;
        const deal = g.fresh && t !== drawn ? dealFrom(seat, i) : null;
        stand(rel, {
          key: String(t.id),
          kind: t.k,
          local: [x0 + i * step + (t === drawn ? 0.4 : 0), (TH * OWN_SCALE) / 2 + lift, HAND_Z + 0.2],
          tilt: -0.38,
          scale: OWN_SCALE,
          handId: t.id,
          glow: t.id === selected,
          mark: t.k === focusKind && t.id !== focusId,
          spawn: t === drawn ? drawSpawn(seat) : deal?.spawn,
          delay: deal?.delay,
        });
      });
    } else if (ended && p.hand) {
      // reveal: lay the hand face up
      const w = flatW(rel, 0.95);
      const x0 = -((p.hand.length - 1) * w) / 2;
      p.hand.forEach((t, i) =>
        lay(rel, {
          key: String(t.id),
          kind: t.k,
          local: [x0 + i * w, (TD * 0.95) / 2, HAND_Z],
          scale: 0.95,
          spawn: handCenter,
          glow: g.result?.winner === seat,
        }),
      );
    } else {
      const hasDrawn = g.turn === seat && g.phase === "discard" && p.handCount % 3 === 2;
      const step = TW * 1.01;
      const x0 = -((p.handCount - 1) * step) / 2;
      for (let i = 0; i < p.handCount; i++) {
        const isDrawn = hasDrawn && i === p.handCount - 1;
        const deal = g.fresh && !isDrawn ? dealFrom(seat, i) : null;
        stand(rel, {
          key: `h${seat}-${i}`,
          kind: null,
          local: [x0 + i * step + (isDrawn ? 0.35 : 0), TH / 2, HAND_Z],
          tilt: 0,
          scale: 1,
          spawn: isDrawn ? drawSpawn(seat) : deal?.spawn,
          delay: deal?.delay,
        });
      }
    }

    // ----- melds: right-hand side, from the seat's point of view -----
    const mw = flatW(rel, MELD_SCALE);
    let cursor = 7.6;
    for (const m of p.melds) {
      const start = cursor - m.tiles.length * mw;
      m.tiles.forEach((t, j) =>
        lay(rel, {
          key: String(t.id),
          kind: t.k,
          local: [start + (j + 0.5) * mw, (TD * MELD_SCALE) / 2, MELD_Z],
          scale: MELD_SCALE,
          spawn: handCenter,
          faceDown: m.type === "kong" && m.concealed && (j === 0 || j === 3),
        }),
      );
      cursor = start - 0.25;
    }
    if (g.kongTile && g.kongTile.seat === seat) {
      lay(rel, {
        key: String(g.kongTile.tile.id),
        kind: g.kongTile.tile.k,
        local: [cursor - mw / 2, (TD * MELD_SCALE) / 2 + 0.6, MELD_Z],
        scale: MELD_SCALE,
        spawn: handCenter,
        glow: true,
      });
    }

    // ----- flowers: left-hand side -----
    const fw = flatW(rel, FLOWER_SCALE);
    p.flowers.forEach((t, j) =>
      lay(rel, {
        key: String(t.id),
        kind: t.k,
        local: [-7.6 + (j + 0.5) * fw, (TD * FLOWER_SCALE) / 2, MELD_Z + 0.1],
        scale: FLOWER_SCALE,
        spawn: drawSpawn(seat) ?? handCenter,
      }),
    );

    // ----- discards: rows of six in front of each seat -----
    const river = p.discards.filter((d) => !d.claimed);
    const dw = flatW(rel, DISCARD_SCALE) * 1.02;
    const dh = flatH(rel, DISCARD_SCALE) * 1.04;
    // side rivers start further out so their corners clear the top/bottom rivers
    const z0 = rel % 2 ? 2.95 : 3.0;
    river.forEach((d, i) => {
      const row = Math.min(Math.floor(i / PER_ROW), 3);
      const col = i - row * PER_ROW;
      lay(rel, {
        key: String(d.tile.id),
        kind: d.tile.k,
        local: [(col - (PER_ROW - 1) / 2) * dw, (TD * DISCARD_SCALE) / 2, z0 + row * dh],
        scale: DISCARD_SCALE,
        spawn: handCenter,
        glow: g.lastDiscard?.tile.id === d.tile.id,
      });
    });
  });

  // ----- wall: drawn from the front, replacements from the back -----
  const removed = new Set<number>();
  for (let i = 0; i < g.wallFront; i++) removed.add(i);
  for (let j = 0; j < g.wallBack; j++) removed.add(143 - (j ^ 1));
  for (let slot = 0; slot < 144; slot++) {
    if (removed.has(slot)) continue;
    const { rel, pos } = wallSlot(slot, g.dealer, viewer);
    out.push({ key: `w${slot}`, kind: null, pos, rot: [FACE_DOWN, SEAT_ANGLE[rel], 0], scale: WALL_SCALE });
  }

  return out;
}

/** How many copies of a kind you can see: your hand plus every river and meld. */
export function seenCount(g: GameView, ownSeat: number | null, kind: TileKind): number {
  let n = 0;
  g.players.forEach((p, s) => {
    if (s === ownSeat) n += (p.hand ?? []).filter((t) => t.k === kind).length;
    n += p.discards.filter((d) => !d.claimed && d.tile.k === kind).length;
    for (const m of p.melds) {
      const hidden = (j: number) => m.type === "kong" && m.concealed && (j === 0 || j === 3);
      n += m.tiles.filter((t, j) => t.k === kind && !hidden(j)).length;
    }
  });
  return n;
}
