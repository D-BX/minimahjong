import { TERMINALS_AND_HONORS } from "./tiles";

// A set inside a decomposition. For chows, idx is the lowest tile.
export interface SetPart {
  type: "chow" | "pung";
  idx: number;
}

export interface Decomp {
  pair: number;
  sets: SetPart[];
}

/** Every way to split a 34-count array into one pair plus sets. */
export function decompositions(c: number[]): Decomp[] {
  const total = c.reduce((a, b) => a + b, 0);
  if (total % 3 !== 2) return [];
  const out: Decomp[] = [];
  const w = c.slice();
  for (let p = 0; p < 34; p++) {
    if (w[p] < 2) continue;
    w[p] -= 2;
    extract(w, [], (sets) => out.push({ pair: p, sets }));
    w[p] += 2;
  }
  return out;
}

function extract(c: number[], acc: SetPart[], emit: (s: SetPart[]) => void) {
  let i = 0;
  while (i < 34 && c[i] === 0) i++;
  if (i === 34) return emit(acc.slice());
  if (c[i] >= 3) {
    c[i] -= 3;
    acc.push({ type: "pung", idx: i });
    extract(c, acc, emit);
    acc.pop();
    c[i] += 3;
  }
  if (i < 27 && i % 9 <= 6 && c[i + 1] > 0 && c[i + 2] > 0) {
    c[i]--, c[i + 1]--, c[i + 2]--;
    acc.push({ type: "chow", idx: i });
    extract(c, acc, emit);
    acc.pop();
    c[i]++, c[i + 1]++, c[i + 2]++;
  }
}

export function isSevenPairs(c: number[]): boolean {
  let pairs = 0;
  for (const n of c) {
    if (n === 2) pairs++;
    else if (n !== 0) return false;
  }
  return pairs === 7;
}

export function isThirteenOrphans(c: number[]): boolean {
  let total = 0;
  let pair = false;
  for (let i = 0; i < 34; i++) {
    if (c[i] === 0) continue;
    if (!TERMINALS_AND_HONORS.includes(i)) return false;
    total += c[i];
    if (c[i] === 2) pair = true;
    if (c[i] > 2) return false;
  }
  return total === 14 && pair && TERMINALS_AND_HONORS.every((i) => c[i] > 0);
}

/**
 * Tiles away from tenpai (0 = ready, -1 = complete) for a standard hand,
 * given how many melds are already exposed.
 */
export function normalShanten(c: number[], exposed: number): number {
  const w = c.slice();
  let best = 8;
  const go = (i: number, sets: number, partial: number, pair: number) => {
    while (i < 34 && w[i] === 0) i++;
    if (i >= 34) {
      const s = sets + exposed;
      const p = Math.min(partial, 4 - s);
      const v = 8 - 2 * s - p - pair;
      if (v < best) best = v;
      return;
    }
    if (w[i] >= 3) {
      w[i] -= 3;
      go(i, sets + 1, partial, pair);
      w[i] += 3;
    }
    if (i < 27 && i % 9 <= 6 && w[i + 1] && w[i + 2]) {
      w[i]--, w[i + 1]--, w[i + 2]--;
      go(i, sets + 1, partial, pair);
      w[i]++, w[i + 1]++, w[i + 2]++;
    }
    if (w[i] >= 2) {
      w[i] -= 2;
      if (!pair) go(i, sets, partial, 1);
      go(i, sets, partial + 1, pair);
      w[i] += 2;
    }
    if (i < 27 && i % 9 <= 7 && w[i + 1]) {
      w[i]--, w[i + 1]--;
      go(i, sets, partial + 1, pair);
      w[i]++, w[i + 1]++;
    }
    if (i < 27 && i % 9 <= 6 && w[i + 2]) {
      w[i]--, w[i + 2]--;
      go(i, sets, partial + 1, pair);
      w[i]++, w[i + 2]++;
    }
    // treat all copies of i as isolated and move on
    const n = w[i];
    w[i] = 0;
    go(i + 1, sets, partial, pair);
    w[i] = n;
  };
  go(0, 0, 0, 0);
  return best;
}

export function sevenPairsShanten(c: number[]): number {
  let pairs = 0;
  let kinds = 0;
  for (const n of c) {
    if (n > 0) kinds++;
    if (n >= 2) pairs++;
  }
  return 6 - pairs + Math.max(0, 7 - kinds);
}

export function orphansShanten(c: number[]): number {
  let kinds = 0;
  let pair = false;
  for (const i of TERMINALS_AND_HONORS) {
    if (c[i] > 0) kinds++;
    if (c[i] >= 2) pair = true;
  }
  return 13 - kinds - (pair ? 1 : 0);
}

export function shanten(c: number[], exposed: number): number {
  const n = normalShanten(c, exposed);
  if (exposed > 0) return n;
  return Math.min(n, sevenPairsShanten(c), orphansShanten(c));
}
