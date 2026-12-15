import {
  basePoints,
  tileName,
  type Claim,
  type ClientMsg,
  type GameView,
  type Meld,
  type RoomView,
  type Tile,
  type TileKind,
} from "@mm/shared";
import { createContext, useContext, useEffect, useState } from "react";
import { PATTERNS, TERMS } from "../glossary";
import { relSeat, seenCount } from "./layout";

export const WIND_CHARS = ["東", "南", "西", "北"];
export const WIND_NAMES = ["East", "South", "West", "North"];
const REL_POS = ["bottom", "right", "top", "left"] as const;

export const TileArtContext = createContext<Map<TileKind, string>>(new Map());

/** A tile face drawn as a little physical tile (ivory face, jade back edge). */
export function TileImg({ k, size = 34 }: { k: TileKind; size?: number }) {
  const urls = useContext(TileArtContext);
  return (
    <span className="tile-img" style={{ width: size, height: size * 1.33 }} title={tileName(k)}>
      {urls.get(k) && <img src={urls.get(k)} alt={tileName(k)} />}
    </span>
  );
}

/** Red ink seal / chop with a character in it. */
export function Seal({ ch, title, small }: { ch: string; title?: string; small?: boolean }) {
  return (
    <span className={`seal${small ? " small" : ""}`} title={title}>
      {ch}
    </span>
  );
}

function useNow(active: boolean) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [active]);
  return now;
}

export function Countdown({ deadline, total }: { deadline: number | null; total: number }) {
  const now = useNow(!!deadline);
  if (!deadline) return null;
  const left = Math.max(0, deadline - now);
  return (
    <div className={`countdown${left < 5000 ? " urgent" : ""}`}>
      <div className="countdown-bar" style={{ width: `${Math.min(100, (left / total) * 100)}%` }} />
      <span>{Math.ceil(left / 1000)}s</span>
    </div>
  );
}

// ---------- seat nameplates ----------

export function SeatPlates({ view, viewer }: { view: RoomView; viewer: number }) {
  const g = view.game!;
  return (
    <>
      {g.players.map((p, seat) => {
        const info = view.seats[seat];
        const rel = relSeat(seat, viewer);
        const active = g.phase !== "ended" && g.waitingOn.includes(seat);
        const thinking = active && info?.bot;
        return (
          <div key={seat} className={`plate plate-${REL_POS[rel]}${active ? " active" : ""}`}>
            <Seal ch={WIND_CHARS[p.wind]} title={`${WIND_NAMES[p.wind]} seat`} />
            <div className="plate-body">
              <div className="plate-name">
                {info?.name ?? "—"}
                {seat === g.dealer && (
                  <span className="dealer-chip" title="Dealer (莊): sits East and deals">
                    莊
                  </span>
                )}
              </div>
              <div className="plate-meta">
                <span className={`plate-score${p.score < 0 ? " neg" : p.score > 0 ? " pos" : ""}`}>
                  {p.score > 0 ? `+${p.score}` : p.score}
                </span>
                {seat === view.you && <span className="plate-note">you</span>}
                {info?.bot && <span className="plate-note">bot</span>}
                {info && !info.connected && <span className="plate-note warn">away</span>}
                {thinking && <span className="thinking" aria-label="thinking" />}
              </div>
            </div>
          </div>
        );
      })}
    </>
  );
}

// ---------- callouts for calls / wins ----------

const CALLS: Record<string, [string, string]> = {
  chow: ["上", "Chow"],
  pung: ["碰", "Pung"],
  kong: ["槓", "Kong"],
  win: ["食糊", "Mahjong!"],
};

export function Callout({ game, viewer }: { game: GameView; viewer: number }) {
  const [shown, setShown] = useState<{ seq: number; seat: number; type: string } | null>(null);
  const a = game.lastAction;
  useEffect(() => {
    if (!a || !CALLS[a.type]) return;
    setShown(a);
    const id = setTimeout(() => setShown(null), 1600);
    return () => clearTimeout(id);
  }, [a?.seq]);
  if (!shown) return null;
  const [zh, en] =
    shown.type === "win" && game.result?.from === null ? ["自摸", "Self-drawn!"] : CALLS[shown.type];
  return (
    <div key={shown.seq} className={`callout callout-${REL_POS[relSeat(shown.seat, viewer)]}`}>
      <span className="callout-zh">{zh}</span>
      <span className="callout-en">{en}</span>
    </div>
  );
}

// ---------- your actions ----------

function CallButton({ zh, en, sub, onClick, win }: { zh: string; en: string; sub: string; onClick: () => void; win?: boolean }) {
  return (
    <button className={`btn call${win ? " win" : ""}`} onClick={onClick}>
      <span className="call-zh">{zh}</span>
      <span className="call-text">
        <b>{en}</b>
        <small>{sub}</small>
      </span>
    </button>
  );
}

export function ActionBar({
  view,
  send,
  selected,
}: {
  view: RoomView;
  send: (m: ClientMsg) => void;
  selected: number | null;
}) {
  const g = view.game!;
  const you = g.you;
  if (view.you === null || !you || g.phase === "ended") return null;
  const act = (claim: Claim) => send({ t: "act", action: { t: "claim", claim } });
  const myHand = g.players[view.you].hand ?? [];

  if (you.claim && !you.responded) {
    const c = you.claim;
    const tile = g.phase === "robkong" ? g.kongTile?.tile : g.lastDiscard?.tile;
    const byId = (id: number) => myHand.find((t) => t.id === id)!;
    return (
      <div className="action-bar claim">
        <div className="claim-tile">
          {tile && <TileImg k={tile.k} size={40} />}
          <span>
            {g.phase === "robkong" ? "Rob the kong?" : "Want it?"}
            {tile && <small>{tileName(tile.k)}</small>}
          </span>
        </div>
        <div className="claim-buttons">
          {c.win && <CallButton zh="食糊" en="Win" sub="Mahjong!" win onClick={() => act({ type: "win" })} />}
          {c.kong && <CallButton zh="槓" en="Kong" sub="four of a kind" onClick={() => act({ type: "kong" })} />}
          {c.pung && <CallButton zh="碰" en="Pung" sub="three of a kind" onClick={() => act({ type: "pung" })} />}
          {c.chows.map((ids) => (
            <button key={ids.join()} className="btn call" onClick={() => act({ type: "chow", ids })}>
              <span className="call-zh">上</span>
              <span className="call-text">
                <b>Chow</b>
                <span className="chow-tiles">
                  {sortedKinds([byId(ids[0]), byId(ids[1]), tile!]).map((k, i) => (
                    <TileImg key={i} k={k} size={18} />
                  ))}
                </span>
              </span>
            </button>
          ))}
          <button className="btn ghost" onClick={() => act({ type: "pass" })}>
            Pass
          </button>
        </div>
        <Countdown deadline={view.deadline} total={10_000} />
      </div>
    );
  }

  if (g.phase === "discard" && g.turn === view.you) {
    const sel = myHand.find((t) => t.id === selected);
    return (
      <div className="action-bar">
        <span className="hint">
          {sel ? (
            <>
              Tap <b>{tileName(sel.k)}</b> again to throw it
            </>
          ) : (
            "Your turn: pick a tile to discard"
          )}
        </span>
        <div className="claim-buttons">
          {sel && (
            <button className="btn primary" onClick={() => send({ t: "act", action: { t: "discard", id: sel.id } })}>
              Discard
            </button>
          )}
          {you.kongs.map((k) => (
            <button key={k} className="btn call" onClick={() => send({ t: "act", action: { t: "kong", k } })}>
              <span className="call-zh">槓</span>
              <span className="call-text">
                <b>Kong</b>
                <TileImg k={k} size={16} />
              </span>
            </button>
          ))}
          {you.canTsumo && (
            <CallButton
              zh="自摸"
              en="Win"
              sub="you drew it yourself!"
              win
              onClick={() => send({ t: "act", action: { t: "tsumo" } })}
            />
          )}
        </div>
        <Countdown deadline={view.deadline} total={60_000} />
      </div>
    );
  }

  if (g.waitingOn.length && g.phase !== "discard") {
    return <div className="action-bar subtle">Someone's thinking about that tile…</div>;
  }
  return null;
}

function sortedKinds(tiles: Tile[]): TileKind[] {
  return tiles.map((t) => t.k).sort();
}

/** "2 of 4 seen": how many of the tile you're looking at are already out of play. */
export function SeenChip({ view, focus }: { view: RoomView; focus: number | null }) {
  const g = view.game!;
  if (view.you === null || focus === null) return null;
  const t = g.players[view.you].hand?.find((x) => x.id === focus);
  if (!t) return null;
  const seen = seenCount(g, view.you, t.k);
  const left = 4 - seen;
  return (
    <div className="seen-chip">
      <TileImg k={t.k} size={20} />
      <span>
        <b>{tileName(t.k)}</b>: {seen} of 4 showing ·{" "}
        {left === 0 ? "none left anywhere" : `${left} still hidden`}
      </span>
    </div>
  );
}

// ---------- end of hand ----------

export function ResultPanel({ view, send }: { view: RoomView; send: (m: ClientMsg) => void }) {
  const g = view.game!;
  const r = g.result!;
  const [hidden, setHidden] = useState(false);
  const names = view.seats.map((s, i) => s?.name ?? WIND_NAMES[i]);
  if (hidden) {
    return (
      <button className="btn primary result-reopen" onClick={() => setHidden(false)}>
        Back to the score slip
      </button>
    );
  }
  const winner = r.winner !== null ? g.players[r.winner] : null;
  const readyDone = view.you !== null && view.ready[view.you];
  const selfDraw = r.from === null;
  return (
    <div className="result-backdrop">
      <div className="slip result">
        {r.kind === "draw" ? (
          <div className="slip-head">
            <Seal ch="流" />
            <div>
              <h2>Draw game</h2>
              <p className="muted">流局: the wall ran out and nobody won. The dealer deals again.</p>
            </div>
          </div>
        ) : (
          <>
            <div className="slip-head">
              <Seal ch={selfDraw ? "摸" : "糊"} />
              <div>
                <h2>
                  {names[r.winner!]} {r.winner === view.you ? "win" : "wins"}!
                </h2>
                <p className="muted">
                  {selfDraw ? "Self-drawn (自摸): everyone pays." : `Off ${names[r.from!]}'s discard. They pay double.`}
                </p>
              </div>
            </div>
            <div className="result-hand">
              {winner!.hand!.map((t) => (
                <TileImg key={t.id} k={t.k} size={34} />
              ))}
              {winner!.melds.map((m, i) => (
                <MeldImgs key={i} m={m} />
              ))}
              {winner!.flowers.length > 0 && (
                <span className="meld">
                  {winner!.flowers.map((t) => (
                    <TileImg key={t.id} k={t.k} size={24} />
                  ))}
                </span>
              )}
            </div>
            <ul className="patterns">
              {r.score!.patterns.map((p, i) => {
                const info = PATTERNS[p.name];
                return (
                  <li key={i}>
                    <div className="pattern-line">
                      <span className="pattern-name">
                        {p.name}
                        {info && <span className="zh">{info.zh}</span>}
                      </span>
                      <span className="leader" />
                      <span className="pattern-faan">+{p.faan}</span>
                    </div>
                    {info && (
                      <div className="pattern-desc">
                        {info.literally && <i>“{info.literally}”: </i>}
                        {info.desc}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
            <div className="faan-total">
              <div className="faan-stamp">
                {r.score!.faan}
                <span>番</span>
              </div>
              <p>
                <b>
                  {r.score!.faan} faan{r.score!.limit ? " (limit hand!)" : ""}
                </b>
                <br />
                Faan are doubles: each one doubles the payout, so this hand is worth{" "}
                <b>{basePoints(r.score!.faan)}</b> points
                {selfDraw ? " from each player." : `, ×2 from ${names[r.from!]}.`}
              </p>
            </div>
          </>
        )}
        <div className="payments">
          {g.players.map((p, i) => (
            <div key={i} className={`pay${i === view.you ? " me" : ""}`}>
              <span className="pay-name">{names[i]}</span>
              <span className={`pay-delta ${r.payments[i] > 0 ? "pos" : r.payments[i] < 0 ? "neg" : ""}`}>
                {r.payments[i] > 0 ? `+${r.payments[i]}` : r.payments[i] || "±0"}
              </span>
              <span className="pay-total">total {p.score}</span>
            </div>
          ))}
        </div>
        <div className="result-actions">
          <button className="btn ghost" onClick={() => setHidden(true)}>
            Look at the table
          </button>
          {view.you !== null && (
            <button className="btn primary" disabled={readyDone} onClick={() => send({ t: "ready" })}>
              {readyDone ? "Waiting for others…" : "Deal the next hand"}
            </button>
          )}
        </div>
        <Countdown deadline={view.deadline} total={30_000} />
      </div>
    </div>
  );
}

function MeldImgs({ m }: { m: Meld }) {
  return (
    <span className="meld">
      {m.tiles.map((t) => (
        <TileImg key={t.id} k={t.k} size={28} />
      ))}
    </span>
  );
}

// ---------- glossary ----------

export function Glossary({ onClose }: { onClose: () => void }) {
  return (
    <div className="result-backdrop" onClick={onClose}>
      <div className="slip glossary" onClick={(e) => e.stopPropagation()}>
        <div className="slip-head">
          <Seal ch="問" />
          <div>
            <h2>What does that mean?</h2>
            <p className="muted">A cheat sheet for the Cantonese words around the table.</p>
          </div>
          <button className="icon-btn close" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>
        {TERMS.map((section) => (
          <section key={section.title}>
            <h3>{section.title}</h3>
            <dl>
              {section.items.map((t) => (
                <div key={t.term} className="term">
                  <dt>
                    {t.term} <span className="zh">{t.zh}</span>
                  </dt>
                  <dd>
                    {t.literally && <i>“{t.literally}”. </i>}
                    {t.desc}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
        <section>
          <h3>Scoring patterns</h3>
          <dl>
            {Object.entries(PATTERNS).map(([name, info]) => (
              <div key={name} className="term">
                <dt>
                  {name} <span className="zh">{info.zh}</span>
                </dt>
                <dd>
                  {info.literally && <i>“{info.literally}”. </i>}
                  {info.desc}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      </div>
    </div>
  );
}
