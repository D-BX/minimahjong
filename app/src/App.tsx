import { lazy, Suspense, useEffect, useState } from "react";
import { Home } from "./Home";
import { Lobby } from "./Lobby";
import { savedName, useRoom } from "./net";

const GameScreen = lazy(() => import("./game/GameScreen").then((m) => ({ default: m.GameScreen })));

function codeFromPath() {
  const m = location.pathname.match(/^\/r\/([A-Za-z0-9]{3,8})$/);
  return m ? m[1].toUpperCase() : null;
}

export function App() {
  const [code, setCode] = useState(codeFromPath);
  const [name, setName] = useState(savedName);

  useEffect(() => {
    const onPop = () => setCode(codeFromPath());
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const go = (c: string | null) => {
    history.pushState(null, "", c ? `/r/${c}` : "/");
    setCode(c);
  };

  if (!code || !name) {
    return <Home code={code} name={name} onName={setName} onEnter={go} />;
  }
  return <Room code={code} name={name} onLeave={() => go(null)} />;
}

function Room({ code, name, onLeave }: { code: string; name: string; onLeave: () => void }) {
  const { view, send, error, online } = useRoom(code, name);
  const loading = (text: string) => (
    <div className="center-screen">
      <div className="spinner" />
      <p className="muted">{text}</p>
    </div>
  );
  return (
    <>
      {!view ? (
        loading(`Joining room ${code}…`)
      ) : view.started && view.game ? (
        <Suspense fallback={loading("Setting the table…")}>
          <GameScreen view={view} send={send} onLeave={onLeave} />
        </Suspense>
      ) : (
        <Lobby view={view} send={send} onLeave={onLeave} />
      )}
      {error && <div className="toast">{error}</div>}
      {view && !online && <div className="toast warn">Reconnecting…</div>}
    </>
  );
}
