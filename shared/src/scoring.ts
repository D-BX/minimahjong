import { counts, isBonus, isHonor, kindIndex, suitOf, type Tile, type TileKind } from "./tiles";
import { decompositions, isSevenPairs, isThirteenOrphans, type Decomp } from "./win";

export interface Meld {
  type: "chow" | "pung" | "kong";
  tiles: Tile[];
  concealed: boolean;
  /** seat the claimed tile came from, null for self-made melds */
  from: number | null;
}

export interface WinContext {
  /** concealed tiles including the winning tile */
  concealed: Tile[];
  melds: Meld[];
  flowers: Tile[];
  winTile: TileKind;
  selfDraw: boolean;
  /** 0=E 1=S 2=W 3=N */
  seatWind: number;
  prevailing: number;
  lastTile?: boolean;
  afterKong?: boolean;
  robbingKong?: boolean;
  heavenly?: boolean;
  earthly?: boolean;
}

export interface Pattern {
  name: string;
  faan: number;
}

export interface ScoreResult {
  faan: number;
  limit: boolean;
  patterns: Pattern[];
}

export const LIMIT = 13;

interface FullSet {
  type: "chow" | "pung";
  idx: number;
  concealed: boolean;
  kong: boolean;
}

const WIND_IDX = 27;
const DRAGON_IDX = 31;

/** Best score for this hand, or null when it is not a complete hand. */
export function scoreHand(ctx: WinContext): ScoreResult | null {
  const c = counts(ctx.concealed);
  const candidates: ScoreResult[] = [];

  if (ctx.melds.length === 0 && isThirteenOrphans(c)) {
    candidates.push(limitHand("Thirteen Orphans"));
  }

  for (const d of decompositions(c)) {
    if (d.sets.length + ctx.melds.length !== 4) continue;
    candidates.push(scoreStandard(ctx, d));
  }

  if (ctx.melds.length === 0 && isSevenPairs(c)) {
    const p: Pattern[] = [{ name: "Seven Pairs", faan: 4 }];
    p.push(...suitPatterns(allKinds(ctx)));
    candidates.push(finish(ctx, p));
  }

  if (candidates.length === 0) return null;
  return candidates.reduce((a, b) => (b.faan > a.faan ? b : a));
}

function scoreStandard(ctx: WinContext, d: Decomp): ScoreResult {
  const winIdx = kindIndex(ctx.winTile);
  // On a discard win, a pung made with the winning tile counts as exposed
  // unless the tile can be read as part of the pair or a chow instead.
  const winInOther =
    d.pair === winIdx || d.sets.some((s) => s.type === "chow" && winIdx >= s.idx && winIdx <= s.idx + 2);
  let exposedWinPung = !ctx.selfDraw && !winInOther;

  const sets: FullSet[] = [
    ...ctx.melds.map((m) => ({
      type: m.type === "chow" ? ("chow" as const) : ("pung" as const),
      idx: kindIndex(m.tiles[0].k),
      concealed: m.concealed,
      kong: m.type === "kong",
    })),
    ...d.sets.map((s) => {
      let concealed = true;
      if (exposedWinPung && s.type === "pung" && s.idx === winIdx) {
        concealed = false;
        exposedWinPung = false;
      }
      return { ...s, concealed, kong: false };
    }),
  ];

  const pungs = sets.filter((s) => s.type === "pung");
  const isValueHonor = (i: number) =>
    i >= DRAGON_IDX || i === WIND_IDX + ctx.seatWind || i === WIND_IDX + ctx.prevailing;

  // Limit hands
  const kinds = allKinds(ctx);
  const dragonPungs = pungs.filter((s) => s.idx >= DRAGON_IDX).length;
  const windPungs = pungs.filter((s) => s.idx >= WIND_IDX && s.idx < DRAGON_IDX).length;
  if (dragonPungs === 3) return limitHand("Great Three Dragons");
  if (windPungs === 4) return limitHand("Great Four Winds");
  if (kinds.every(isHonor)) return limitHand("All Honors");
  if (pungs.length === 4 && kinds.every((k) => !isHonor(k) && (k[1] === "1" || k[1] === "9")))
    return limitHand("All Terminals");
  if (pungs.length === 4 && pungs.every((s) => s.concealed)) return limitHand("Four Concealed Pungs");
  if (sets.filter((s) => s.kong).length === 4) return limitHand("Four Kongs");
  if (ctx.melds.length === 0 && isNineGates(counts(ctx.concealed))) return limitHand("Nine Gates");

  const p: Pattern[] = [];
  if (pungs.length === 4) p.push({ name: "All Pungs", faan: 3 });
  if (pungs.length === 0 && !isValueHonor(d.pair)) p.push({ name: "All Chows", faan: 1 });
  p.push(...suitPatterns(kinds));

  for (const s of pungs) {
    if (s.idx >= DRAGON_IDX) p.push({ name: `${dragonName(s.idx)} Pung`, faan: 1 });
    if (s.idx === WIND_IDX + ctx.seatWind) p.push({ name: "Seat Wind", faan: 1 });
    if (s.idx === WIND_IDX + ctx.prevailing) p.push({ name: "Prevailing Wind", faan: 1 });
  }
  if (dragonPungs === 2 && d.pair >= DRAGON_IDX) p.push({ name: "Small Three Dragons", faan: 3 });
  if (windPungs === 3 && d.pair >= WIND_IDX && d.pair < DRAGON_IDX) p.push({ name: "Small Four Winds", faan: 6 });
  if (pungs.length === 4 && kinds.every((k) => isHonor(k) || k[1] === "1" || k[1] === "9"))
    p.push({ name: "Terminals & Honors", faan: 1 });

  return finish(ctx, p);
}

/** Patterns shared by every hand shape: winning conditions and flowers. */
function finish(ctx: WinContext, p: Pattern[]): ScoreResult {
  if (ctx.heavenly) return limitHand("Heavenly Hand");
  if (ctx.earthly) return limitHand("Earthly Hand");
  if (ctx.selfDraw) p.push({ name: "Self Drawn", faan: 1 });
  if (ctx.melds.every((m) => m.concealed)) p.push({ name: "Concealed Hand", faan: 1 });
  if (ctx.lastTile) p.push({ name: ctx.selfDraw ? "Last Tile Self-Draw" : "Last Tile Discard", faan: 1 });
  if (ctx.afterKong) p.push({ name: "Win after Kong", faan: 1 });
  if (ctx.robbingKong) p.push({ name: "Robbing the Kong", faan: 1 });

  if (ctx.flowers.length === 0) p.push({ name: "No Flowers", faan: 1 });
  const seatNo = String(ctx.seatWind + 1);
  for (const f of ctx.flowers) {
    if (f.k[1] === seatNo) p.push({ name: f.k[0] === "f" ? "Seat Flower" : "Seat Season", faan: 1 });
  }
  if (ctx.flowers.filter((f) => f.k[0] === "f").length === 4) p.push({ name: "All Four Flowers", faan: 2 });
  if (ctx.flowers.filter((f) => f.k[0] === "x").length === 4) p.push({ name: "All Four Seasons", faan: 2 });

  const faan = Math.min(LIMIT, p.reduce((a, b) => a + b.faan, 0));
  return { faan, limit: faan >= LIMIT, patterns: p };
}

function limitHand(name: string): ScoreResult {
  return { faan: LIMIT, limit: true, patterns: [{ name, faan: LIMIT }] };
}

function suitPatterns(kinds: TileKind[]): Pattern[] {
  const suits = new Set(kinds.map(suitOf).filter((s) => s !== null));
  const honors = kinds.some(isHonor);
  if (suits.size === 1 && !honors) return [{ name: "Pure One Suit", faan: 7 }];
  if (suits.size === 1 && honors) return [{ name: "Mixed One Suit", faan: 3 }];
  return [];
}

function allKinds(ctx: WinContext): TileKind[] {
  return [...ctx.concealed, ...ctx.melds.flatMap((m) => m.tiles)].map((t) => t.k).filter((k) => !isBonus(k));
}

function isNineGates(c: number[]): boolean {
  for (let s = 0; s < 3; s++) {
    const base = s * 9;
    const suitTotal = c.slice(base, base + 9).reduce((a, b) => a + b, 0);
    if (suitTotal !== 14) continue;
    const need = [3, 1, 1, 1, 1, 1, 1, 1, 3];
    if (need.every((n, i) => c[base + i] >= n)) return true;
  }
  return false;
}

function dragonName(i: number) {
  return ["Red Dragon", "Green Dragon", "White Dragon"][i - DRAGON_IDX];
}

/** Base points for a faan count; limit hands cap at 2^10. */
export function basePoints(faan: number): number {
  return 2 ** Math.min(faan, 10);
}
