import { useState, type CSSProperties } from "react";
import { Seal } from "./game/Hud";
import { saveName } from "./net";

const LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ";
const newCode = () => Array.from({ length: 4 }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join("");

const HERO_TILES = ["Chun", "Hatsu", "Ton", "Sou1", "Pin5", "Man8"];

interface Props {
  code: string | null;
  name: string;
  onName: (n: string) => void;
  onEnter: (code: string) => void;
}

export function Home({ code, name, onName, onEnter }: Props) {
  const [draft, setDraft] = useState(name);
  const [join, setJoin] = useState(code ?? "");

  const enter = (c: string) => {
    const n = draft.trim();
    if (!n) return;
    saveName(n);
    onName(n);
    onEnter(c);
  };

  return (
    <div className="home">
      <div className="home-inner">
        <div className="hero">
          <div className="hero-tiles" aria-hidden>
            {HERO_TILES.map((t, i) => (
              <span key={t} className="hero-tile" style={{ "--i": i } as CSSProperties}>
                <img src={`/tiles/${t}.svg`} alt="" />
              </span>
            ))}
          </div>
          <h1>
            <Seal ch="麻雀" />
            <span>
              Mini <em>Mahjong</em>
            </span>
          </h1>
          <p className="tagline">
            A proper Hong Kong table for you and the group chat. Short a player? Auntie Mei and Uncle Wong are always
            free.
          </p>
        </div>

        <div className="slip home-card">
          <label className="field">
            <span>What do we call you?</span>
            <input
              value={draft}
              maxLength={20}
              placeholder="Your name"
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && enter(code ?? newCode())}
              autoFocus
            />
          </label>

          {code ? (
            <button className="btn primary big" disabled={!draft.trim()} onClick={() => enter(code)}>
              Take a seat in room {code}
            </button>
          ) : (
            <>
              <button className="btn primary big" disabled={!draft.trim()} onClick={() => enter(newCode())}>
                Open a new table
              </button>
              <div className="divider">
                <span>got a code from a friend?</span>
              </div>
              <div className="join-row">
                <input
                  value={join}
                  maxLength={8}
                  placeholder="ABCD"
                  className="code-input"
                  onChange={(e) => setJoin(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))}
                  onKeyDown={(e) => e.key === "Enter" && join.length >= 3 && enter(join)}
                />
                <button className="btn" disabled={!draft.trim() || join.length < 3} onClick={() => enter(join)}>
                  Join
                </button>
              </div>
            </>
          )}
        </div>
      </div>
      <footer className="credits">
        Tiles by FluffyStuff (CC0). Flowers &amp; seasons drawn in-house.
      </footer>
    </div>
  );
}
