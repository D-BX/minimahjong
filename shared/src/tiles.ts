// Tile kinds:
//   m1-m9 characters, p1-p9 dots, s1-s9 bamboo
//   we/ws/ww/wn winds, dr/dg/dw dragons
//   f1-f4 flowers, x1-x4 seasons (bonus tiles, never part of a hand)
export type Suit = "m" | "p" | "s";
export type TileKind = string;

export interface Tile {
  id: number;
  k: TileKind;
}

export const SUITS: Suit[] = ["m", "p", "s"];
export const WINDS = ["we", "ws", "ww", "wn"] as const;
export const DRAGONS = ["dr", "dg", "dw"] as const;
export const BONUS = ["f1", "f2", "f3", "f4", "x1", "x2", "x3", "x4"] as const;

// The 34 playable kinds, in index order used by count arrays.
export const KINDS: TileKind[] = [
  ...SUITS.flatMap((s) => Array.from({ length: 9 }, (_, i) => `${s}${i + 1}`)),
  ...WINDS,
  ...DRAGONS,
];

const KIND_INDEX = new Map(KINDS.map((k, i) => [k, i]));

export function kindIndex(k: TileKind): number {
  const i = KIND_INDEX.get(k);
  if (i === undefined) throw new Error(`not a playable tile: ${k}`);
  return i;
}

export const isBonus = (k: TileKind) => k[0] === "f" || k[0] === "x";
export const isSuited = (k: TileKind) => k[0] === "m" || k[0] === "p" || k[0] === "s";
export const isHonor = (k: TileKind) => k[0] === "w" || k[0] === "d";
export const isDragon = (k: TileKind) => k[0] === "d";
export const isWind = (k: TileKind) => k[0] === "w";
export const isTerminal = (k: TileKind) => isSuited(k) && (k[1] === "1" || k[1] === "9");
export const isTerminalOrHonor = (k: TileKind) => isTerminal(k) || isHonor(k);
export const suitOf = (k: TileKind): Suit | null => (isSuited(k) ? (k[0] as Suit) : null);
export const rankOf = (k: TileKind) => Number(k[1]);

// Index helpers for count arrays (0-26 suited, 27-30 winds, 31-33 dragons)
export const idxIsSuited = (i: number) => i < 27;
export const idxIsTerminalOrHonor = (i: number) => i >= 27 || i % 9 === 0 || i % 9 === 8;

export const TERMINALS_AND_HONORS = KINDS.filter(isTerminalOrHonor).map(kindIndex);

export function fullSet(): Tile[] {
  const tiles: Tile[] = [];
  let id = 0;
  for (const k of KINDS) for (let c = 0; c < 4; c++) tiles.push({ id: id++, k });
  for (const k of BONUS) tiles.push({ id: id++, k });
  return tiles;
}

// mulberry32: small seeded PRNG so games can be replayed in tests
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle<T>(arr: T[], rand: () => number): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function counts(tiles: { k: TileKind }[]): number[] {
  const c = new Array(34).fill(0);
  for (const t of tiles) c[kindIndex(t.k)]++;
  return c;
}

export function sortTiles(tiles: Tile[]): Tile[] {
  return tiles.slice().sort((a, b) => order(a.k) - order(b.k) || a.id - b.id);
}

function order(k: TileKind) {
  return isBonus(k) ? 100 + BONUS.indexOf(k as (typeof BONUS)[number]) : kindIndex(k);
}

const NAMES: Record<string, string> = {
  we: "East", ws: "South", ww: "West", wn: "North",
  dr: "Red Dragon", dg: "Green Dragon", dw: "White Dragon",
  f1: "Plum", f2: "Orchid", f3: "Chrysanthemum", f4: "Bamboo",
  x1: "Spring", x2: "Summer", x3: "Autumn", x4: "Winter",
};
const SUIT_NAMES: Record<Suit, string> = { m: "Characters", p: "Dots", s: "Bamboo" };

export function tileName(k: TileKind): string {
  if (isSuited(k)) return `${k[1]} ${SUIT_NAMES[k[0] as Suit]}`;
  return NAMES[k] ?? k;
}
