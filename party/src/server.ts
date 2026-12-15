import { routePartykitRequest, Server, type Connection } from "partyserver";
import {
  apply,
  botAction,
  createGame,
  gameView,
  nextHand,
  pendingSeats,
  type ClientMsg,
  type Game,
  type RoomView,
  type ServerMsg,
} from "@mm/shared";

interface Seat {
  token: string | null;
  name: string;
  bot: boolean;
}

const BOT_NAMES = ["Auntie Mei", "Uncle Wong", "Grandma Lee", "Mr. Chan"];
const TURN_TIMEOUT = 60_000;
const CLAIM_TIMEOUT = 10_000;
const NEXT_HAND_TIMEOUT = 30_000;
const BOT_TURN_DELAY = 900;
const BOT_CLAIM_DELAY = 500;

type Env = { Main: DurableObjectNamespace<Room> };

// Not hibernating: game state and turn timers live in memory while anyone is connected.
export class Room extends Server<Env> {
  seats: (Seat | null)[] = [null, null, null, null];
  hostToken: string | null = null;
  minFaan = 3;
  game: Game | null = null;
  ready = [false, false, false, false];
  /** connection id -> player token */
  tokens = new Map<string, string>();
  names = new Map<string, string>();
  timer: ReturnType<typeof setTimeout> | null = null;
  deadline: number | null = null;
  deadlineKey = "";

  onClose(conn: Connection) {
    this.tokens.delete(conn.id);
    this.update();
  }

  onMessage(sender: Connection, raw: string | ArrayBuffer | ArrayBufferView) {
    if (typeof raw !== "string") return;
    let msg: ClientMsg;
    try {
      msg = JSON.parse(raw);
    } catch {
      return;
    }
    if (msg.t === "hello") {
      this.tokens.set(sender.id, msg.token);
      this.names.set(msg.token, (msg.name || "Player").slice(0, 20));
      this.hostToken ??= msg.token;
      const seat = this.seatOf(msg.token);
      if (seat !== null) this.seats[seat]!.name = this.names.get(msg.token)!;
      return this.update();
    }
    const token = this.tokens.get(sender.id);
    if (!token) return;
    const err = this.handle(token, msg);
    if (err) this.send(sender, { t: "error", msg: err });
    this.update();
  }

  handle(token: string, msg: ClientMsg): string | null {
    const isHost = this.isHost(token);
    const mySeat = this.seatOf(token);
    switch (msg.t) {
      case "sit": {
        const target = this.seats[msg.seat];
        if (msg.seat < 0 || msg.seat > 3) return "bad seat";
        if (target && !target.bot) return "seat taken";
        if (this.game) {
          // mid-game you may take over a bot's seat, but not switch seats
          if (mySeat !== null) return "already seated";
          if (!target) return "seat empty";
        } else if (mySeat !== null) {
          this.seats[mySeat] = null;
        }
        this.seats[msg.seat] = { token, name: this.names.get(token) ?? "Player", bot: false };
        return null;
      }
      case "stand":
        if (this.game) return "game in progress";
        if (mySeat !== null) this.seats[mySeat] = null;
        return null;
      case "bot": {
        if (!isHost) return "only the host can add bots";
        if (this.game) return "game in progress";
        const s = this.seats[msg.seat];
        if (msg.on && !s) this.seats[msg.seat] = { token: null, name: BOT_NAMES[msg.seat], bot: true };
        if (!msg.on && s?.bot) this.seats[msg.seat] = null;
        return null;
      }
      case "config":
        if (!isHost || this.game) return "cannot change settings now";
        this.minFaan = Math.max(0, Math.min(8, Math.floor(msg.minFaan)));
        return null;
      case "start":
        if (!isHost) return "only the host can start";
        if (this.game) return "already started";
        if (!this.seats.some((s) => s && !s.bot)) return "sit down first";
        for (let i = 0; i < 4; i++) this.seats[i] ??= { token: null, name: BOT_NAMES[i], bot: true };
        this.game = createGame(this.minFaan, Math.random);
        return null;
      case "act": {
        if (!this.game || mySeat === null) return "not playing";
        return apply(this.game, mySeat, msg.action);
      }
      case "ready": {
        if (!this.game || this.game.phase !== "ended" || mySeat === null) return null;
        this.ready[mySeat] = true;
        if (this.humanSeats().every((s) => this.ready[s])) this.startNextHand();
        return null;
      }
      default:
        return null;
    }
  }

  // ---------- helpers ----------

  seatOf(token: string): number | null {
    const i = this.seats.findIndex((s) => s?.token === token);
    return i < 0 ? null : i;
  }

  connected(token: string | null) {
    if (!token) return false;
    for (const t of this.tokens.values()) if (t === token) return true;
    return false;
  }

  /** The host is whoever created the room; if they leave, the first connected seated human. */
  isHost(token: string) {
    if (token === this.hostToken) return true;
    if (this.connected(this.hostToken)) return false;
    const first = this.seats.find((s) => s && !s.bot && this.connected(s.token));
    return first?.token === token;
  }

  /** Seats with a connected human; everyone else is played by a bot. */
  humanSeats() {
    return [0, 1, 2, 3].filter((i) => {
      const s = this.seats[i];
      return s && !s.bot && this.connected(s.token);
    });
  }

  startNextHand() {
    if (!this.game) return;
    nextHand(this.game, Math.random);
    this.ready = [false, false, false, false];
  }

  // ---------- timing ----------

  update() {
    this.schedule();
    this.broadcast();
  }

  schedule() {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    const g = this.game;
    if (!g) {
      this.deadline = null;
      return;
    }

    const key = `${g.seq}:${g.phase}`;
    if (key !== this.deadlineKey) {
      this.deadlineKey = key;
      const wait = g.phase === "ended" ? NEXT_HAND_TIMEOUT : g.phase === "discard" ? TURN_TIMEOUT : CLAIM_TIMEOUT;
      this.deadline = Date.now() + wait;
    }

    if (g.phase === "ended") {
      if (this.humanSeats().length === 0) return;
      this.timer = setTimeout(() => {
        this.startNextHand();
        this.update();
      }, this.deadline! - Date.now());
      return;
    }

    const humans = this.humanSeats();
    const pending = pendingSeats(g);
    const bot = pending.find((s) => !humans.includes(s));
    if (bot !== undefined) {
      const delay = g.phase === "discard" ? BOT_TURN_DELAY : BOT_CLAIM_DELAY;
      this.timer = setTimeout(() => this.act(bot), delay);
    } else if (pending.length) {
      this.timer = setTimeout(() => {
        // out of time: humans pass on claims, or auto-play their turn
        for (const s of pendingSeats(g)) this.act(s, false);
        this.update();
      }, Math.max(0, this.deadline! - Date.now()));
    }
  }

  act(seat: number, update = true) {
    const g = this.game;
    if (!g || !pendingSeats(g).includes(seat)) return;
    // bots play properly; a timed-out human passes on claims or has their turn auto-played
    const passOnly = this.humanSeats().includes(seat) && g.phase !== "discard";
    apply(g, seat, passOnly ? { t: "claim", claim: { type: "pass" } } : botAction(g, seat));
    if (update) this.update();
  }

  broadcast() {
    for (const conn of this.getConnections()) {
      const token = this.tokens.get(conn.id);
      if (token) this.send(conn, { t: "state", view: this.view(token) });
    }
  }

  view(token: string): RoomView {
    const you = this.seatOf(token);
    return {
      code: this.name,
      you,
      host: this.isHost(token),
      seats: this.seats.map((s) =>
        s ? { name: s.name, bot: s.bot, connected: s.bot || this.connected(s.token) } : null,
      ),
      minFaan: this.minFaan,
      started: !!this.game,
      game: this.game ? gameView(this.game, you) : null,
      ready: this.ready,
      deadline: this.deadline,
    };
  }

  send(conn: Connection, msg: ServerMsg) {
    conn.send(JSON.stringify(msg));
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    return (await routePartykitRequest(request, env)) || new Response("Not Found", { status: 404 });
  },
} satisfies ExportedHandler<Env>;
