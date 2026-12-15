import type { ClientMsg, RoomView } from "@mm/shared";
import { useCallback, useEffect, useRef, useState } from "react";
import { ActionBar, Callout, Glossary, ResultPanel, SeatPlates, SeenChip, TileArtContext, WIND_CHARS, WIND_NAMES } from "./Hud";
import { chime, clack, isMuted, setMuted } from "./sound";
import { Table3D } from "./Table3D";
import { loadTileArt, type TileArt } from "./textures";

interface Props {
  view: RoomView;
  send: (m: ClientMsg) => void;
  onLeave: () => void;
}

export function GameScreen({ view, send, onLeave }: Props) {
  const g = view.game!;
  const [art, setArt] = useState<TileArt | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [hovered, setHovered] = useState<number | null>(null);
  const [muted, setMutedState] = useState(isMuted());
  const [help, setHelp] = useState(false);
  const [hints, setHints] = useState(loadHints);
  const viewer = view.you ?? 0;

  useEffect(() => {
    loadTileArt().then(setArt);
  }, []);

  useSounds(view);

  // Drop the selection once the tile leaves your hand or the turn moves on.
  const myTurn = g.phase === "discard" && g.turn === view.you;
  useEffect(() => {
    if (!myTurn) setSelected(null);
  }, [myTurn, g.lastAction?.seq]);

  const onPick = useCallback(
    (id: number) => {
      if (!myTurn) return setSelected((s) => (s === id ? null : id));
      if (selected === id) {
        send({ t: "act", action: { t: "discard", id } });
        setSelected(null);
      } else {
        setSelected(id);
        clack(0.15);
      }
    },
    [myTurn, selected, send],
  );

  if (!art) {
    return (
      <div className="center-screen">
        <div className="spinner" />
        <p className="muted">Setting the table…</p>
      </div>
    );
  }

  const takeable = view.you === null ? view.seats.map((s, i) => (s?.bot ? i : -1)).filter((i) => i >= 0) : [];

  return (
    <TileArtContext.Provider value={art.urls}>
      <div className="game">
        <Table3D
          game={g}
          viewer={viewer}
          ownSeat={view.you}
          textures={art.textures}
          selected={selected}
          hovered={hovered}
          hints={hints}
          onHover={setHovered}
          onPick={onPick}
        />
        <div className="hud">
          <div className="topbar">
            <div className="round" title="The prevailing wind (圈風) for this round">
              <span className="round-wind">{WIND_CHARS[g.prevailing]}</span>
              <div>
                <div className="round-title">
                  {WIND_NAMES[g.prevailing]} round <span className="muted">· hand {g.handNo + 1}</span>
                </div>
                <div className="round-meta">
                  <span title="Tiles left in the wall">
                    <span className="wall-icon" /> {g.wallCount} left
                  </span>
                  <span title="Room code">room {view.code}</span>
                  <span title="Minimum faan needed to win">{view.minFaan} faan min</span>
                </div>
              </div>
            </div>
            <div className="topbar-actions">
              <button
                className={`icon-btn${hints ? " on" : ""}`}
                title={hints ? "Hints on: hover a tile to see how many are showing" : "Turn on hints"}
                aria-pressed={hints}
                onClick={() => {
                  setHints(!hints);
                  saveHints(!hints);
                }}
              >
                <BulbIcon />
              </button>
              <button className="icon-btn" title="What do these words mean?" onClick={() => setHelp(true)}>
                ?
              </button>
              <button
                className="icon-btn"
                title={muted ? "Unmute" : "Mute"}
                onClick={() => {
                  setMuted(!muted);
                  setMutedState(!muted);
                }}
              >
                <SpeakerIcon muted={muted} />
              </button>
              <button className="icon-btn" title="Leave room" onClick={onLeave}>
                ✕
              </button>
            </div>
          </div>
          <div className="rotate-hint">Turn your phone sideways for a bigger table</div>
          <SeatPlates view={view} viewer={viewer} />
          <Callout game={g} viewer={viewer} />
          {hints && <SeenChip view={view} focus={hovered ?? selected} />}
          <ActionBar view={view} send={send} selected={selected} />
          {takeable.length > 0 && (
            <div className="spectator panel">
              <span>You're watching. Take over a bot's seat:</span>
              {takeable.map((s) => (
                <button key={s} className="btn" onClick={() => send({ t: "sit", seat: s })}>
                  {view.seats[s]!.name}
                </button>
              ))}
            </div>
          )}
          {g.phase === "ended" && g.result && <ResultPanel view={view} send={send} />}
          {help && <Glossary onClose={() => setHelp(false)} />}
        </div>
      </div>
    </TileArtContext.Provider>
  );
}

function useSounds(view: RoomView) {
  const g = view.game!;
  const last = useRef(g.lastAction?.seq ?? 0);
  useEffect(() => {
    const a = g.lastAction;
    if (!a || a.seq === last.current) return;
    last.current = a.seq;
    if (a.type === "discard") clack(0.6);
    else if (a.type === "draw" && a.seat === view.you) clack(0.25);
    else if (a.type === "win") chime([523, 659, 784, 1047]);
    else if (a.type === "chow" || a.type === "pung" || a.type === "kong") chime();
  }, [g.lastAction, view.you]);
}

function SpeakerIcon({ muted }: { muted: boolean }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
      <path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor" />
      {muted ? <path d="M17 9l5 6M22 9l-5 6" /> : <path d="M17 8.5a5 5 0 0 1 0 7M19.5 6a8.5 8.5 0 0 1 0 12" />}
    </svg>
  );
}

function loadHints() {
  try {
    return localStorage.getItem("mm-hints") === "1";
  } catch {
    return false;
  }
}

function saveHints(on: boolean) {
  try {
    localStorage.setItem("mm-hints", on ? "1" : "0");
  } catch {
    /* private mode */
  }
}

function BulbIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2V16h5v-.1c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z" />
    </svg>
  );
}
