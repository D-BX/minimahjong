import { describe, expect, it } from "vitest";
import { apply, botAction, createGame, nextHand, pendingSeats, rng, type Game } from "../src";
import { tiles } from "./helpers";

/** Put a known hand into a seat, keeping the game otherwise as dealt. */
function setHand(g: Game, seat: number, s: string) {
  g.players[seat].hand = tiles(s);
}

describe("engine", () => {
  it("deals 13 tiles each plus one for the dealer", () => {
    const g = createGame(0, rng(1));
    const sizes = g.players.map((p) => p.hand.length);
    expect(sizes).toEqual([14, 13, 13, 13]);
    const total = g.players.reduce((n, p) => n + p.hand.length + p.flowers.length, 0) + g.wall.length;
    expect(total).toBe(144);
  });

  it("gives a win priority over a pung, and head bump to the nearest winner", () => {
    const g = createGame(0, rng(2));
    setHand(g, 0, "m5 p1 p1 p1 p2 p2 p2 p3 p3 p3 s1 s1 s1 s9");
    setHand(g, 1, "m5 m5 we ws ww wn dr dg dw m1 m9 s1 s9");
    setHand(g, 2, "m3 m4 p4 p5 p6 s4 s5 s6 s7 s8 s9 dr dr");
    setHand(g, 3, "m3 m4 p4 p5 p6 s4 s5 s6 s7 s8 s9 dg dg");
    expect(apply(g, 0, { t: "discard", id: g.players[0].hand[0].id })).toBeNull();
    expect(g.phase).toBe("claim");
    expect(g.options[1]?.pung).toBe(true);
    expect(g.options[2]?.win).toBe(true);
    expect(g.options[3]?.win).toBe(true);
    apply(g, 1, { t: "claim", claim: { type: "pung" } });
    apply(g, 3, { t: "claim", claim: { type: "win" } });
    apply(g, 2, { t: "claim", claim: { type: "win" } });
    expect(g.phase).toBe("ended");
    expect(g.result?.winner).toBe(2);
    expect(g.result?.payments[0]).toBeLessThan(0);
    expect(g.scores.reduce((a, b) => a + b, 0)).toBe(0);
  });

  it("only lets the next player chow", () => {
    const g = createGame(0, rng(3));
    setHand(g, 0, "m5 p1 p1 p1 p2 p2 p2 p3 p3 p3 s1 s1 s1 s9");
    setHand(g, 1, "m3 m4 we we ws ws ww ww wn wn dr dg dw");
    setHand(g, 2, "m3 m4 we we ws ws ww ww wn wn dr dg dw");
    setHand(g, 3, "m3 m4 we we ws ws ww ww wn wn dr dg dw");
    apply(g, 0, { t: "discard", id: g.players[0].hand[0].id });
    expect(g.options[1]?.chows.length).toBe(1);
    expect(g.options[2]).toBeNull();
    apply(g, 1, { t: "claim", claim: { type: "chow", ids: g.options[1]!.chows[0] } });
    expect(g.turn).toBe(1);
    expect(g.players[1].melds[0].tiles.map((t) => t.k)).toEqual(["m3", "m4", "m5"]);
  });

  it("plays many all-bot hands without errors", () => {
    let wins = 0;
    let draws = 0;
    for (let seed = 0; seed < 25; seed++) {
      const g = createGame(3, rng(seed));
      for (let hand = 0; hand < 4; hand++) {
        let steps = 0;
        while (g.phase !== "ended") {
          const seat = pendingSeats(g)[0];
          const err = apply(g, seat, botAction(g, seat));
          expect(err).toBeNull();
          if (++steps > 2000) throw new Error("hand did not finish");
        }
        if (g.result!.kind === "win") wins++;
        else draws++;
        const tileCount = g.players.reduce(
          (n, p) => n + p.hand.length + p.flowers.length + p.discards.filter((d) => !d.claimed).length +
            p.melds.reduce((m, x) => m + x.tiles.length, 0),
          0,
        ) + g.wall.length + (g.kongTile ? 1 : 0);
        expect(tileCount).toBe(144);
        expect(g.scores.reduce((a, b) => a + b, 0)).toBe(0);
        nextHand(g, rng(seed * 100 + hand));
      }
    }
    console.log(`bot hands: ${wins} wins, ${draws} draws`);
    expect(wins).toBeGreaterThan(draws / 3);
  }, 120_000);
});
