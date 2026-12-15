import { describe, expect, it } from "vitest";
import { counts, decompositions, isSevenPairs, isThirteenOrphans, shanten } from "../src";
import { tiles } from "./helpers";

const c = (s: string) => counts(tiles(s));

describe("win detection", () => {
  it("finds a standard hand", () => {
    expect(decompositions(c("m1 m2 m3 p4 p5 p6 s7 s8 s9 we we we dr dr")).length).toBeGreaterThan(0);
  });

  it("finds ambiguous decompositions", () => {
    // 111222333 can be three pungs or three chows
    const d = decompositions(c("m1 m1 m1 m2 m2 m2 m3 m3 m3 p5 p5 p5 s9 s9"));
    expect(d.length).toBe(2);
  });

  it("rejects incomplete hands", () => {
    expect(decompositions(c("m1 m2 m4 p4 p5 p6 s7 s8 s9 we we we dr dr"))).toEqual([]);
  });

  it("does not chow across suits or honors", () => {
    expect(decompositions(c("m8 m9 p1 p4 p5 p6 s7 s8 s9 we we we dr dr"))).toEqual([]);
  });

  it("recognises seven pairs and thirteen orphans", () => {
    expect(isSevenPairs(c("m1 m1 m3 m3 p4 p4 s5 s5 we we dr dr dg dg"))).toBe(true);
    expect(isThirteenOrphans(c("m1 m9 p1 p9 s1 s9 we ws ww wn dr dg dw dw"))).toBe(true);
    expect(isThirteenOrphans(c("m1 m9 p1 p9 s1 s9 we ws ww wn dr dg dg dg"))).toBe(false);
  });

  it("computes shanten", () => {
    expect(shanten(c("m1 m2 m3 p4 p5 p6 s7 s8 s9 we we we dr"), 0)).toBe(0);
    expect(shanten(c("m1 m2 m3 p4 p5 p6 s7 s8 s9 we we we dr dr"), 0)).toBe(-1);
    expect(shanten(c("m1 m4 m7 p2 p5 p8 s3 s6 s9 we ws ww wn"), 0)).toBeGreaterThan(3);
    // with one exposed meld, 10 concealed tiles
    expect(shanten(c("m1 m2 m3 p4 p5 p6 s7 s8 dr dr"), 1)).toBe(0);
  });
});
