import type { ClientMsg, RoomView, ServerMsg } from "@mm/shared";
import PartySocket from "partysocket";
import { useCallback, useEffect, useRef, useState } from "react";

const HOST = import.meta.env.VITE_PARTYKIT_HOST || `${location.hostname}:1999`;

function storage(key: string, make: () => string): string {
  try {
    let v = localStorage.getItem(key);
    if (!v) {
      v = make();
      localStorage.setItem(key, v);
    }
    return v;
  } catch {
    return make();
  }
}

/** Stable per-browser id so a refresh rejoins the same seat. */
export const playerToken = storage("mm-token", () => crypto.randomUUID());

export function savedName(): string {
  try {
    return localStorage.getItem("mm-name") ?? "";
  } catch {
    return "";
  }
}

export function saveName(name: string) {
  try {
    localStorage.setItem("mm-name", name);
  } catch {
    /* private mode */
  }
}

export function useRoom(code: string, name: string) {
  const [view, setView] = useState<RoomView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [online, setOnline] = useState(false);
  const sock = useRef<PartySocket | null>(null);

  useEffect(() => {
    const s = new PartySocket({ host: HOST, room: code });
    sock.current = s;
    const hello = () => {
      setOnline(true);
      s.send(JSON.stringify({ t: "hello", token: playerToken, name } satisfies ClientMsg));
    };
    s.addEventListener("open", hello);
    s.addEventListener("close", () => setOnline(false));
    s.addEventListener("message", (e) => {
      const msg = JSON.parse(e.data) as ServerMsg;
      if (msg.t === "state") setView(msg.view);
      else {
        setError(msg.msg);
        setTimeout(() => setError(null), 2500);
      }
    });
    return () => s.close();
  }, [code, name]);

  const send = useCallback((msg: ClientMsg) => sock.current?.send(JSON.stringify(msg)), []);
  return { view, send, error, online };
}
