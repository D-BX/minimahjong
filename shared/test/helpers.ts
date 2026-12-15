import type { Meld, Tile } from "../src";

let nextId = 1000;

/** "m1 m2 m3 we we" -> tiles */
export function tiles(s: string): Tile[] {
  return s.split(/\s+/).filter(Boolean).map((k) => ({ id: nextId++, k }));
}

export function meld(type: Meld["type"], s: string, concealed = false): Meld {
  return { type, tiles: tiles(s), concealed, from: concealed ? null : 0 };
}
