import { canTsumo, selfKongs, seatWind, type Action, type Claim, type Game } from "./engine";
import { counts, kindIndex, type Tile } from "./tiles";
import { shanten } from "./win";

const DRAGON_IDX = 31;
const WIND_IDX = 27;

/** Pick an action for a seat the game is waiting on. */
export function botAction(g: Game, seat: number): Action {
  if (g.phase === "discard") return turnAction(g, seat);
  return { t: "claim", claim: claimDecision(g, seat) };
}

function turnAction(g: Game, seat: number): Action {
  if (canTsumo(g, seat)) return { t: "tsumo" };
  const p = g.players[seat];
  const c = counts(p.hand);
  const now = shanten(c, p.melds.length);
  for (const k of selfKongs(g, seat)) {
    const idx = kindIndex(k);
    const after = c.slice();
    after[idx] = 0;
    if (shanten(after, p.melds.length + 1) <= now) return { t: "kong", k };
  }
  return { t: "discard", id: chooseDiscard(g, seat).id };
}

/** Lowest shanten after discarding, then most useful draws, then suit focus. */
export function chooseDiscard(g: Game, seat: number): Tile {
  const p = g.players[seat];
  const c = counts(p.hand);
  const exposed = p.melds.length;
  const visible = visibleCounts(g);
  const focus = focusSuit(g, seat);

  let best: Tile = p.hand[p.hand.length - 1];
  let bestScore = -Infinity;
  const seen = new Set<string>();
  for (const t of p.hand) {
    if (seen.has(t.k)) continue;
    seen.add(t.k);
    const i = kindIndex(t.k);
    c[i]--;
    const s = shanten(c, exposed);
    let accept = 0;
    for (let k = 0; k < 34; k++) {
      if (!nearHand(c, k)) continue;
      const left = 4 - c[k] - visible[k];
      if (left <= 0) continue;
      c[k]++;
      if (shanten(c, exposed) < s) accept += left;
      c[k]--;
    }
    c[i]++;
    let score = -s * 1000 + accept * 10;
    // Keep honors that score; lean towards one suit so hands reach the minimum faan.
    if (isValueHonor(g, seat, i) && c[i] >= 2) score -= 40;
    if (focus !== null && i < 27 && Math.floor(i / 9) !== focus) score += 15;
    if (score > bestScore) {
      bestScore = score;
      best = t;
    }
  }
  return best;
}

function claimDecision(g: Game, seat: number): Claim {
  const opt = g.options[seat]!;
  if (opt.win) return { type: "win" };
  const tile = g.lastDiscard?.tile;
  if (!tile) return { type: "pass" };
  const p = g.players[seat];
  const c = counts(p.hand);
  const i = kindIndex(tile.k);
  const now = shanten(c, p.melds.length);
  const focus = focusSuit(g, seat);
  const fitsPlan = isValueHonor(g, seat, i) || (focus !== null && (i >= 27 || Math.floor(i / 9) === focus));

  if (opt.kong) {
    const after = c.slice();
    after[i] -= 3;
    if (shanten(after, p.melds.length + 1) <= now) return { type: "kong" };
  }
  if (opt.pung && fitsPlan) {
    const after = c.slice();
    after[i] -= 2;
    if (bestAfterDiscard(after, p.melds.length + 1) < now) return { type: "pung" };
  }
  if (opt.chows.length && focus !== null && Math.floor(i / 9) === focus) {
    let bestIds: [number, number] | null = null;
    let bestS = now;
    for (const ids of opt.chows) {
      const after = c.slice();
      for (const id of ids) after[kindIndex(p.hand.find((t) => t.id === id)!.k)]--;
      const s = bestAfterDiscard(after, p.melds.length + 1);
      if (s < bestS) {
        bestS = s;
        bestIds = ids;
      }
    }
    if (bestIds) return { type: "chow", ids: bestIds };
  }
  return { type: "pass" };
}

function bestAfterDiscard(c: number[], exposed: number): number {
  let best = Infinity;
  for (let i = 0; i < 34; i++) {
    if (!c[i]) continue;
    c[i]--;
    best = Math.min(best, shanten(c, exposed));
    c[i]++;
  }
  return best;
}

function nearHand(c: number[], k: number): boolean {
  if (c[k] > 0) return true;
  if (k >= 27) return false;
  const r = k % 9;
  for (let d = -2; d <= 2; d++) if (d !== 0 && r + d >= 0 && r + d <= 8 && c[k + d] > 0) return true;
  return false;
}

function isValueHonor(g: Game, seat: number, i: number) {
  return i >= DRAGON_IDX || i === WIND_IDX + seatWind(g, seat) || i === WIND_IDX + g.prevailing;
}

/** The suit worth chasing for Mixed/Pure One Suit, if the hand leans heavily into one. */
function focusSuit(g: Game, seat: number): number | null {
  const p = g.players[seat];
  const tiles = [...p.hand, ...p.melds.flatMap((m) => m.tiles)];
  const per = [0, 0, 0];
  let suited = 0;
  for (const t of tiles) {
    const i = kindIndex(t.k);
    if (i < 27) {
      per[Math.floor(i / 9)]++;
      suited++;
    }
  }
  const top = per.indexOf(Math.max(...per));
  const chowSuits = new Set(p.melds.filter((m) => m.type === "chow").map((m) => m.tiles[0].k[0]));
  if (chowSuits.size > 1) return null;
  return per[top] >= Math.max(7, suited * 0.6) ? top : null;
}

/** Tiles this seat can see outside its own hand: discards and melds. */
function visibleCounts(g: Game): number[] {
  const v = new Array(34).fill(0);
  for (let s = 0; s < 4; s++) {
    const p = g.players[s];
    for (const d of p.discards) v[kindIndex(d.tile.k)]++;
    for (const m of p.melds) for (const t of m.tiles) v[kindIndex(t.k)]++;
  }
  // claimed discards also appear in a meld; don't count them twice
  for (let s = 0; s < 4; s++)
    for (const d of g.players[s].discards) if (d.claimed) v[kindIndex(d.tile.k)]--;
  return v;
}
