import type { ClientMsg, RoomView } from "@mm/shared";
import { useState } from "react";
import { Glossary, Seal, WIND_CHARS, WIND_NAMES } from "./game/Hud";

interface Props {
  view: RoomView;
  send: (m: ClientMsg) => void;
  onLeave: () => void;
}

const FAAN_OPTIONS: [number, string][] = [
  [0, "anything goes"],
  [1, "casual"],
  [3, "standard"],
  [5, "high rollers"],
];

export function Lobby({ view, send, onLeave }: Props) {
  const [copied, setCopied] = useState(false);
  const [help, setHelp] = useState(false);
  const link = `${location.origin}/r/${view.code}`;
  const empty = view.seats.filter((s) => !s).length;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard blocked */
    }
  };

  return (
    <div className="lobby">
      <div className="lobby-top">
        <button className="btn ghost small" onClick={onLeave}>
          ← Leave
        </button>
        <button className="btn ghost small" onClick={() => setHelp(true)}>
          New to mahjong?
        </button>
      </div>

      <div className="mini-table">
        <div className="mini-felt">
          <div className="plaque">
            <small>table</small>
            <b>{view.code}</b>
          </div>
        </div>
        {view.seats.map((s, i) => (
          <div key={i} className={`chair chair-${i}${view.you === i ? " mine" : ""}${s ? "" : " empty"}`}>
            <Seal ch={WIND_CHARS[i]} small title={`${WIND_NAMES[i]} seat`} />
            <div className="chair-body">
              <div className="chair-name">
                {s ? s.name : <span className="muted">empty chair</span>}
                {s?.bot && <span className="plate-note">bot</span>}
                {s && !s.connected && <span className="plate-note warn">away</span>}
              </div>
              <div className="chair-actions">
                {view.you !== i && (!s || s.bot) && (
                  <button className="link-btn" onClick={() => send({ t: "sit", seat: i })}>
                    sit here
                  </button>
                )}
                {view.you === i && (
                  <button className="link-btn" onClick={() => send({ t: "stand" })}>
                    stand up
                  </button>
                )}
                {view.host && !s && (
                  <button className="link-btn" onClick={() => send({ t: "bot", seat: i, on: true })}>
                    + bot
                  </button>
                )}
                {view.host && s?.bot && (
                  <button className="link-btn" onClick={() => send({ t: "bot", seat: i, on: false })}>
                    remove
                  </button>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="slip lobby-card">
        <div className="invite">
          <span className="invite-label">Send this to your friends</span>
          <div className="invite-row">
            <input readOnly value={link} onFocus={(e) => e.target.select()} />
            <button className="btn" onClick={copy}>
              {copied ? "Copied!" : "Copy link"}
            </button>
          </div>
        </div>

        <div className="settings">
          <div>
            <b>Minimum to win</b>
            <p className="muted small">
              How many <abbr title="番 faan: scoring points that double the payout">faan</abbr> a hand needs before you
              can declare it.
            </p>
          </div>
          <div className="segmented">
            {FAAN_OPTIONS.map(([f, label]) => (
              <button
                key={f}
                className={view.minFaan === f ? "on" : ""}
                disabled={!view.host}
                onClick={() => send({ t: "config", minFaan: f })}
                title={label}
              >
                {f}
                <small>{label}</small>
              </button>
            ))}
          </div>
        </div>

        {view.host ? (
          <button className="btn primary big" disabled={view.you === null} onClick={() => send({ t: "start" })}>
            {view.you === null
              ? "Pick a chair first"
              : empty
                ? `Deal! (${empty} bot${empty > 1 ? "s" : ""} will join)`
                : "Deal!"}
          </button>
        ) : (
          <p className="muted center">Waiting for the host to deal…</p>
        )}

        <details className="rules">
          <summary>Quick rules</summary>
          <ul>
            <li>
              Build <b>4 sets + a pair</b>. A set is a <b>chow</b> (run, 3-4-5) or a <b>pung</b> (three of a kind).
            </li>
            <li>Tap a tile to pick it, then tap it again to throw it away.</li>
            <li>
              When someone discards, you can grab it for a pung, a kong, or the win. Only the next player can grab it
              for a chow.
            </li>
            <li>
              Your hand needs enough <b>faan</b> (scoring points) to win. The <b>?</b> button in game explains every term.
            </li>
          </ul>
        </details>
      </div>
      {help && <Glossary onClose={() => setHelp(false)} />}
    </div>
  );
}
