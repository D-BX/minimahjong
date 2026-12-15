import type { Action, ClaimOption, Discard, Game, HandResult, LastAction, Phase } from "./engine";
import { canTsumo, pendingSeats, seatWind, selfKongs } from "./engine";
import type { Meld } from "./scoring";
import type { Tile, TileKind } from "./tiles";

export interface SeatInfo {
  name: string;
  bot: boolean;
  connected: boolean;
}

export interface PlayerView {
  handCount: number;
  /** only your own hand, or everyone's once the hand has ended */
  hand: Tile[] | null;
  melds: Meld[];
  flowers: Tile[];
  discards: Discard[];
  wind: number;
  score: number;
}

export interface YourOptions {
  canTsumo: boolean;
  kongs: TileKind[];
  claim: ClaimOption | null;
  responded: boolean;
}

export interface GameView {
  handNo: number;
  dealer: number;
  prevailing: number;
  wallCount: number;
  wallFront: number;
  wallBack: number;
  turn: number;
  phase: Phase;
  drawn: number | null;
  lastDiscard: { tile: Tile; from: number } | null;
  kongTile: { tile: Tile; seat: number } | null;
  lastAction: LastAction | null;
  lastDraw: { seat: number; back: boolean } | null;
  /** no discards yet this hand: clients play the deal animation */
  fresh: boolean;
  players: PlayerView[];
  waitingOn: number[];
  you: YourOptions | null;
  result: HandResult | null;
}

export interface RoomView {
  code: string;
  you: number | null;
  host: boolean;
  seats: (SeatInfo | null)[];
  minFaan: number;
  started: boolean;
  game: GameView | null;
  ready: boolean[];
  /** epoch ms when the current human action times out */
  deadline: number | null;
}

export type ClientMsg =
  | { t: "hello"; token: string; name: string }
  | { t: "sit"; seat: number }
  | { t: "stand" }
  | { t: "bot"; seat: number; on: boolean }
  | { t: "config"; minFaan: number }
  | { t: "start" }
  | { t: "act"; action: Action }
  | { t: "ready" };

export type ServerMsg = { t: "state"; view: RoomView } | { t: "error"; msg: string };

export function gameView(g: Game, you: number | null): GameView {
  const ended = g.phase === "ended";
  const waitingOn = pendingSeats(g);
  return {
    handNo: g.handNo,
    dealer: g.dealer,
    prevailing: g.prevailing,
    wallCount: g.wall.length,
    wallFront: g.wallFront,
    wallBack: g.wallBack,
    turn: g.turn,
    phase: g.phase,
    drawn: you === g.turn ? g.drawn : null,
    lastDiscard: g.lastDiscard,
    kongTile: g.kongTile,
    lastAction: g.lastAction,
    lastDraw: g.lastDraw,
    fresh: g.discardCount === 0 && g.claimsMade === 0,
    waitingOn,
    result: g.result,
    players: g.players.map((p, s) => ({
      handCount: p.hand.length,
      hand: ended || s === you ? p.hand : null,
      melds: p.melds,
      flowers: p.flowers,
      discards: p.discards,
      wind: seatWind(g, s),
      score: g.scores[s],
    })),
    you:
      you === null
        ? null
        : {
            canTsumo: canTsumo(g, you),
            kongs: selfKongs(g, you),
            claim: g.options[you],
            responded: !!g.responses[you],
          },
  };
}
