import { basePoints, LIMIT, scoreHand, type Meld, type ScoreResult, type WinContext } from "./scoring";
import { fullSet, isBonus, isSuited, shuffle, sortTiles, type Tile, type TileKind } from "./tiles";

export type Phase = "discard" | "claim" | "robkong" | "ended";

export interface Discard {
  tile: Tile;
  /** taken by another player's meld; stays in the river greyed out */
  claimed: boolean;
}

export interface PlayerState {
  hand: Tile[];
  melds: Meld[];
  flowers: Tile[];
  discards: Discard[];
}

export interface ClaimOption {
  win: boolean;
  pung: boolean;
  kong: boolean;
  /** pairs of tile ids from the hand that form a chow with the discard */
  chows: [number, number][];
}

export type Claim =
  | { type: "win" }
  | { type: "pung" }
  | { type: "kong" }
  | { type: "chow"; ids: [number, number] }
  | { type: "pass" };

export type Action =
  | { t: "discard"; id: number }
  | { t: "kong"; k: TileKind }
  | { t: "tsumo" }
  | { t: "claim"; claim: Claim };

export interface HandResult {
  kind: "win" | "draw";
  winner: number | null;
  /** discarder, null on self draw */
  from: number | null;
  winTile: Tile | null;
  score: ScoreResult | null;
  payments: number[];
}

export interface LastAction {
  seat: number;
  type: "discard" | "draw" | "chow" | "pung" | "kong" | "win" | "flower";
  seq: number;
}

export interface Game {
  wall: Tile[];
  wallFront: number;
  wallBack: number;
  players: PlayerState[];
  dealer: number;
  prevailing: number;
  handNo: number;
  turn: number;
  phase: Phase;
  /** id of the tile the turn player just drew (null after a claim) */
  drawn: number | null;
  afterKong: boolean;
  lastDiscard: { tile: Tile; from: number } | null;
  /** during robkong: the tile being added to a pung */
  kongTile: { tile: Tile; seat: number } | null;
  options: (ClaimOption | null)[];
  responses: (Claim | null)[];
  discardCount: number;
  claimsMade: number;
  minFaan: number;
  scores: number[];
  result: HandResult | null;
  lastAction: LastAction | null;
  /** where the most recent draw came from, so clients can animate it out of the wall */
  lastDraw: { seat: number; back: boolean } | null;
  seq: number;
}

export const seatWind = (g: Game, seat: number) => (seat - g.dealer + 4) % 4;

export function createGame(minFaan: number, rand: () => number): Game {
  const g: Game = {
    wall: [],
    wallFront: 0,
    wallBack: 0,
    players: [],
    dealer: 0,
    prevailing: 0,
    handNo: 0,
    turn: 0,
    phase: "discard",
    drawn: null,
    afterKong: false,
    lastDiscard: null,
    kongTile: null,
    options: [null, null, null, null],
    responses: [null, null, null, null],
    discardCount: 0,
    claimsMade: 0,
    minFaan,
    scores: [0, 0, 0, 0],
    result: null,
    lastAction: null,
    lastDraw: null,
    seq: 0,
  };
  startHand(g, rand);
  return g;
}

export function startHand(g: Game, rand: () => number) {
  g.wall = shuffle(fullSet(), rand);
  g.wallFront = 0;
  g.wallBack = 0;
  g.players = [0, 1, 2, 3].map(() => ({ hand: [], melds: [], flowers: [], discards: [] }));
  g.phase = "discard";
  g.turn = g.dealer;
  g.afterKong = false;
  g.lastDiscard = null;
  g.kongTile = null;
  g.options = [null, null, null, null];
  g.responses = [null, null, null, null];
  g.discardCount = 0;
  g.claimsMade = 0;
  g.result = null;
  g.lastDraw = null;

  for (let i = 0; i < 4; i++) {
    const seat = (g.dealer + i) % 4;
    for (let n = 0; n < 13; n++) g.players[seat].hand.push(g.wall.shift()!);
  }
  g.wallFront = 52;
  const extra = g.wall.shift()!;
  g.wallFront++;
  g.players[g.dealer].hand.push(extra);
  g.drawn = extra.id;

  // Flowers are set aside and replaced from the back of the wall, dealer first.
  for (let i = 0; i < 4; i++) {
    const seat = (g.dealer + i) % 4;
    const p = g.players[seat];
    while (p.hand.some((t) => isBonus(t.k))) {
      const bonus = p.hand.filter((t) => isBonus(t.k));
      p.hand = p.hand.filter((t) => !isBonus(t.k));
      p.flowers.push(...bonus);
      for (const _ of bonus) {
        const t = g.wall.pop()!;
        g.wallBack++;
        p.hand.push(t);
        if (seat === g.dealer && bonus.some((b) => b.id === g.drawn)) g.drawn = t.id;
      }
    }
    p.hand = sortTiles(p.hand);
  }
  bump(g, g.dealer, "draw");
}

export function nextHand(g: Game, rand: () => number) {
  const r = g.result;
  if (r && r.kind === "win" && r.winner !== g.dealer) {
    g.dealer = (g.dealer + 1) % 4;
    if (g.dealer === 0) g.prevailing = (g.prevailing + 1) % 4;
  }
  g.handNo++;
  startHand(g, rand);
}

function bump(g: Game, seat: number, type: LastAction["type"]) {
  g.seq++;
  g.lastAction = { seat, type, seq: g.seq };
}

/** Draw for `seat`, replacing flowers. Ends the hand as a draw if the wall runs out. */
function drawFor(g: Game, seat: number, fromBack: boolean) {
  const p = g.players[seat];
  g.turn = seat;
  g.phase = "discard";
  g.lastDiscard = null;
  g.options = [null, null, null, null];
  g.responses = [null, null, null, null];
  let back = fromBack;
  for (;;) {
    if (g.wall.length === 0) return endDraw(g);
    const t = back ? g.wall.pop()! : g.wall.shift()!;
    if (back) g.wallBack++;
    else g.wallFront++;
    if (isBonus(t.k)) {
      p.flowers.push(t);
      bump(g, seat, "flower");
      back = true;
      continue;
    }
    p.hand.push(t);
    g.drawn = t.id;
    g.lastDraw = { seat, back };
    bump(g, seat, "draw");
    return;
  }
}

function endDraw(g: Game) {
  g.phase = "ended";
  g.result = { kind: "draw", winner: null, from: null, winTile: null, score: null, payments: [0, 0, 0, 0] };
}

// ---------- win evaluation ----------

export function evalWin(
  g: Game,
  seat: number,
  tile: Tile,
  selfDraw: boolean,
  robbingKong = false,
): ScoreResult | null {
  const p = g.players[seat];
  const concealed = selfDraw ? p.hand : [...p.hand, tile];
  const ctx: WinContext = {
    concealed,
    melds: p.melds,
    flowers: p.flowers,
    winTile: tile.k,
    selfDraw,
    seatWind: seatWind(g, seat),
    prevailing: g.prevailing,
    lastTile: g.wall.length === 0,
    afterKong: selfDraw && g.afterKong,
    robbingKong,
    heavenly: selfDraw && seat === g.dealer && g.discardCount === 0 && g.claimsMade === 0,
    earthly: !selfDraw && g.discardCount === 1 && g.claimsMade === 0 && g.lastDiscard?.from === g.dealer,
  };
  return scoreHand(ctx);
}

function meetsMin(g: Game, s: ScoreResult | null): s is ScoreResult {
  return !!s && (s.faan >= g.minFaan || s.faan >= LIMIT);
}

export function canTsumo(g: Game, seat: number): boolean {
  if (g.phase !== "discard" || g.turn !== seat || g.drawn === null) return false;
  const tile = g.players[seat].hand.find((t) => t.id === g.drawn)!;
  return meetsMin(g, evalWin(g, seat, tile, true));
}

/** Kinds this seat may declare a kong on right now (concealed or added). */
export function selfKongs(g: Game, seat: number): TileKind[] {
  if (g.phase !== "discard" || g.turn !== seat || g.wall.length === 0) return [];
  const p = g.players[seat];
  const out = new Set<TileKind>();
  const byKind = new Map<TileKind, number>();
  for (const t of p.hand) byKind.set(t.k, (byKind.get(t.k) ?? 0) + 1);
  for (const [k, n] of byKind) if (n === 4) out.add(k);
  for (const m of p.melds) if (m.type === "pung" && byKind.has(m.tiles[0].k)) out.add(m.tiles[0].k);
  return [...out];
}

// ---------- actions ----------

export function apply(g: Game, seat: number, a: Action): string | null {
  switch (a.t) {
    case "discard":
      return discard(g, seat, a.id);
    case "kong":
      return declareKong(g, seat, a.k);
    case "tsumo":
      return tsumo(g, seat);
    case "claim":
      return claim(g, seat, a.claim);
  }
}

function discard(g: Game, seat: number, id: number): string | null {
  if (g.phase !== "discard" || g.turn !== seat) return "not your turn";
  const p = g.players[seat];
  const i = p.hand.findIndex((t) => t.id === id);
  if (i < 0) return "tile not in hand";
  const [tile] = p.hand.splice(i, 1);
  p.hand = sortTiles(p.hand);
  p.discards.push({ tile, claimed: false });
  g.discardCount++;
  g.drawn = null;
  g.afterKong = false;
  g.lastDiscard = { tile, from: seat };
  bump(g, seat, "discard");

  let any = false;
  for (let s = 0; s < 4; s++) {
    g.responses[s] = null;
    g.options[s] = s === seat ? null : claimOptions(g, s, tile, seat);
    if (g.options[s]) any = true;
  }
  if (any) g.phase = "claim";
  else drawFor(g, (seat + 1) % 4, false);
  return null;
}

function claimOptions(g: Game, seat: number, tile: Tile, from: number): ClaimOption | null {
  const hand = g.players[seat].hand;
  const win = meetsMin(g, evalWin(g, seat, tile, false));
  const wallLeft = g.wall.length > 0;
  const same = hand.filter((t) => t.k === tile.k);
  const pung = wallLeft && same.length >= 2;
  const kong = wallLeft && same.length >= 3;
  const chows: [number, number][] = [];
  if (wallLeft && seat === (from + 1) % 4 && isSuited(tile.k)) {
    const suit = tile.k[0];
    const r = Number(tile.k[1]);
    const find = (rank: number) => hand.find((t) => t.k === `${suit}${rank}`);
    for (const [a, b] of [
      [r - 2, r - 1],
      [r - 1, r + 1],
      [r + 1, r + 2],
    ]) {
      if (a < 1 || b > 9) continue;
      const ta = find(a);
      const tb = find(b);
      if (ta && tb) chows.push([ta.id, tb.id]);
    }
  }
  if (!win && !pung && !kong && chows.length === 0) return null;
  return { win, pung, kong, chows };
}

function claim(g: Game, seat: number, c: Claim): string | null {
  if (g.phase !== "claim" && g.phase !== "robkong") return "nothing to claim";
  const opt = g.options[seat];
  if (!opt || g.responses[seat]) return "no claim available";
  const ok =
    c.type === "pass" ||
    (c.type === "win" && opt.win) ||
    (c.type === "pung" && opt.pung) ||
    (c.type === "kong" && opt.kong) ||
    (c.type === "chow" && opt.chows.some(([a, b]) => a === c.ids[0] && b === c.ids[1]));
  if (!ok) return "claim not allowed";
  g.responses[seat] = c;
  if (pendingSeats(g).length === 0) resolveClaims(g);
  return null;
}

function resolveClaims(g: Game) {
  const robbing = g.phase === "robkong";
  const from = robbing ? g.kongTile!.seat : g.lastDiscard!.from;
  const tile = robbing ? g.kongTile!.tile : g.lastDiscard!.tile;
  const order = [1, 2, 3].map((d) => (from + d) % 4);
  const res = g.responses;

  // Head bump: the first winner after the discarder takes it.
  const winner = order.find((s) => res[s]?.type === "win");
  if (winner !== undefined) return finishWin(g, winner, from, tile, robbing);

  if (robbing) return completeAddedKong(g);

  const take = (seat: number, used: Tile[], type: Meld["type"]) => {
    const p = g.players[seat];
    const ids = new Set(used.map((t) => t.id));
    p.hand = p.hand.filter((t) => !ids.has(t.id));
    const meldTiles = type === "chow" ? sortTiles([...used, tile]) : [...used, tile];
    p.melds.push({ type, tiles: meldTiles, concealed: false, from });
    g.players[from].discards[g.players[from].discards.length - 1].claimed = true;
    g.claimsMade++;
    g.options = [null, null, null, null];
    g.responses = [null, null, null, null];
    g.lastDiscard = null;
    bump(g, seat, type);
  };

  const pk = order.find((s) => res[s]?.type === "pung" || res[s]?.type === "kong");
  if (pk !== undefined) {
    const p = g.players[pk];
    if (res[pk]!.type === "kong") {
      take(pk, p.hand.filter((t) => t.k === tile.k).slice(0, 3), "kong");
      drawFor(g, pk, true);
      g.afterKong = true;
    } else {
      take(pk, p.hand.filter((t) => t.k === tile.k).slice(0, 2), "pung");
      g.turn = pk;
      g.phase = "discard";
      g.drawn = null;
    }
    return;
  }

  const ch = order.find((s) => res[s]?.type === "chow");
  if (ch !== undefined) {
    const ids = (res[ch] as { type: "chow"; ids: [number, number] }).ids;
    const p = g.players[ch];
    take(ch, p.hand.filter((t) => ids.includes(t.id)), "chow");
    g.turn = ch;
    g.phase = "discard";
    g.drawn = null;
    return;
  }

  drawFor(g, (from + 1) % 4, false);
}

function declareKong(g: Game, seat: number, k: TileKind): string | null {
  if (!selfKongs(g, seat).includes(k)) return "kong not available";
  const p = g.players[seat];
  const inHand = p.hand.filter((t) => t.k === k);
  g.drawn = null;
  if (inHand.length === 4) {
    p.hand = p.hand.filter((t) => t.k !== k);
    p.melds.push({ type: "kong", tiles: inHand, concealed: true, from: null });
    bump(g, seat, "kong");
    drawFor(g, seat, true);
    g.afterKong = true;
    return null;
  }

  // Added kong: other players may rob it to win.
  const tile = inHand[0];
  p.hand = p.hand.filter((t) => t.id !== tile.id);
  g.kongTile = { tile, seat };
  let any = false;
  for (let s = 0; s < 4; s++) {
    g.responses[s] = null;
    g.options[s] = null;
    if (s === seat) continue;
    if (meetsMin(g, evalWin(g, s, tile, false, true))) {
      g.options[s] = { win: true, pung: false, kong: false, chows: [] };
      any = true;
    }
  }
  if (any) g.phase = "robkong";
  else completeAddedKong(g);
  return null;
}

function completeAddedKong(g: Game) {
  const { tile, seat } = g.kongTile!;
  g.kongTile = null;
  const meld = g.players[seat].melds.find((m) => m.type === "pung" && m.tiles[0].k === tile.k)!;
  meld.type = "kong";
  meld.tiles.push(tile);
  bump(g, seat, "kong");
  drawFor(g, seat, true);
  g.afterKong = true;
}

function tsumo(g: Game, seat: number): string | null {
  if (!canTsumo(g, seat)) return "cannot win";
  const tile = g.players[seat].hand.find((t) => t.id === g.drawn)!;
  finishWin(g, seat, null, tile, false);
  return null;
}

function finishWin(g: Game, winner: number, from: number | null, tile: Tile, robbing: boolean) {
  const selfDraw = from === null;
  const score = evalWin(g, winner, tile, selfDraw, robbing)!;
  const p = g.players[winner];
  if (from !== null) {
    p.hand.push(tile);
    if (!robbing) g.players[from].discards[g.players[from].discards.length - 1].claimed = true;
  }
  p.hand = sortTiles(p.hand);

  const base = basePoints(score.faan);
  const payments = [0, 0, 0, 0];
  for (let s = 0; s < 4; s++) {
    if (s === winner) continue;
    const pay = selfDraw ? base : s === from ? base * 2 : 0;
    payments[s] -= pay;
    payments[winner] += pay;
  }
  for (let s = 0; s < 4; s++) g.scores[s] += payments[s];

  g.phase = "ended";
  g.kongTile = null;
  g.options = [null, null, null, null];
  g.responses = [null, null, null, null];
  g.result = { kind: "win", winner, from, winTile: tile, score, payments };
  bump(g, winner, "win");
}

/** Seats the game is waiting on. */
export function pendingSeats(g: Game): number[] {
  if (g.phase === "discard") return [g.turn];
  if (g.phase === "claim" || g.phase === "robkong") {
    return [0, 1, 2, 3].filter((s) => g.options[s] && !g.responses[s]);
  }
  return [];
}
