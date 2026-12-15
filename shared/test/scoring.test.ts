import { describe, expect, it } from "vitest";
import { scoreHand, type WinContext } from "../src";
import { meld, tiles } from "./helpers";

function ctx(hand: string, extra: Partial<WinContext> = {}): WinContext {
  const concealed = tiles(hand);
  return {
    concealed,
    melds: [],
    flowers: tiles("f2"),
    winTile: concealed[concealed.length - 1].k,
    selfDraw: false,
    seatWind: 0,
    prevailing: 0,
    ...extra,
  };
}

const names = (s: ReturnType<typeof scoreHand>) => s!.patterns.map((p) => p.name);

describe("scoring", () => {
  it("returns null for a non-winning hand", () => {
    expect(scoreHand(ctx("m1 m2 m4 p4 p5 p6 s7 s8 s9 we we we dr dr"))).toBeNull();
  });

  it("scores all chows + concealed", () => {
    const s = scoreHand(ctx("m1 m2 m3 p4 p5 p6 s7 s8 s9 m4 m5 m6 p2 p2"))!;
    expect(names(s)).toEqual(["All Chows", "Concealed Hand"]);
    expect(s.faan).toBe(2);
  });

  it("scores all pungs with dragons and winds", () => {
    const s = scoreHand(
      ctx("m1 m1 m1 p9 p9 p9 s5 s5", {
        melds: [meld("pung", "dr dr dr"), meld("pung", "we we we")],
        winTile: "s5",
      }),
    )!;
    expect(names(s)).toEqual(expect.arrayContaining(["All Pungs", "Red Dragon Pung", "Seat Wind", "Prevailing Wind"]));
    expect(s.faan).toBe(6);
  });

  it("scores pure and mixed one suit", () => {
    expect(names(scoreHand(ctx("m1 m2 m3 m4 m5 m6 m7 m8 m9 m2 m3 m4 m5 m5"))!)).toContain("Pure One Suit");
    expect(names(scoreHand(ctx("m1 m2 m3 m4 m5 m6 m7 m8 m9 dg dg dg m5 m5"))!)).toContain("Mixed One Suit");
  });

  it("scores flowers", () => {
    const s = scoreHand(
      ctx("m1 m2 m3 p4 p5 p6 s7 s8 s9 m4 m5 m6 p2 p2", { flowers: tiles("f1 x1 f2"), seatWind: 0 }),
    )!;
    expect(names(s).filter((n) => n.startsWith("Seat"))).toEqual(["Seat Flower", "Seat Season"]);
    expect(names(scoreHand(ctx("m1 m2 m3 p4 p5 p6 s7 s8 s9 m4 m5 m6 p2 p2", { flowers: [] }))!)).toContain(
      "No Flowers",
    );
  });

  it("scores limit hands", () => {
    expect(scoreHand(ctx("m1 m9 p1 p9 s1 s9 we ws ww wn dr dg dw dw"))!.patterns[0].name).toBe("Thirteen Orphans");
    expect(scoreHand(ctx("dr dr dr dg dg dg dw dw dw m2 m3 m4 p5 p5"))!.limit).toBe(true);
    expect(scoreHand(ctx("we we we ws ws ws ww ww ww dr dr dr dg dg"))!.patterns[0].name).toBe("All Honors");
  });

  it("counts a pung completed by a discard as exposed", () => {
    // four pungs, the last made from the discard: not Four Concealed Pungs
    const s = scoreHand(ctx("m1 m1 m1 p2 p2 p2 s3 s3 s3 m7 m7 we we m7", { winTile: "m7" }))!;
    expect(s.limit).toBe(false);
    expect(names(s)).toContain("All Pungs");
    // same hand self-drawn is a limit
    const t = scoreHand(ctx("m1 m1 m1 p2 p2 p2 s3 s3 s3 m7 m7 we we m7", { winTile: "m7", selfDraw: true }))!;
    expect(t.patterns[0].name).toBe("Four Concealed Pungs");
  });

  it("scores seven pairs", () => {
    expect(names(scoreHand(ctx("m1 m1 m3 m3 p4 p4 s5 s5 we we dr dr dg dg"))!)).toContain("Seven Pairs");
  });
});
