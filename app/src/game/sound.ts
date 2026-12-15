// Tiny synthesized sound effects: no audio files needed.
let ctx: AudioContext | null = null;
let muted = false;

try {
  muted = localStorage.getItem("mm-muted") === "1";
} catch {
  /* ignore */
}

export const isMuted = () => muted;
export function setMuted(m: boolean) {
  muted = m;
  try {
    localStorage.setItem("mm-muted", m ? "1" : "0");
  } catch {
    /* ignore */
  }
}

function audio() {
  ctx ??= new AudioContext();
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

/** Tile clack: a short filtered noise burst with a woody resonance. */
export function clack(volume = 0.5) {
  if (muted) return;
  const a = audio();
  const len = Math.floor(a.sampleRate * 0.08);
  const buf = a.createBuffer(1, len, a.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 6);
  const src = a.createBufferSource();
  src.buffer = buf;
  const bp = a.createBiquadFilter();
  bp.type = "bandpass";
  bp.frequency.value = 1800 + Math.random() * 600;
  bp.Q.value = 3;
  const g = a.createGain();
  g.gain.value = volume;
  src.connect(bp).connect(g).connect(a.destination);
  src.start();
}

/** Bright arpeggio for calls and wins. */
export function chime(notes = [660, 880, 1320]) {
  if (muted) return;
  const a = audio();
  notes.forEach((f, i) => {
    const o = a.createOscillator();
    const g = a.createGain();
    o.type = "triangle";
    o.frequency.value = f;
    const t = a.currentTime + i * 0.09;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.18, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
    o.connect(g).connect(a.destination);
    o.start(t);
    o.stop(t + 0.55);
  });
}
