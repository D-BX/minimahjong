import { BONUS, KINDS, type TileKind } from "@mm/shared";
import * as THREE from "three";

const W = 300;
const H = 400;
export const IVORY = "#f7f1e1";

const SVG_FILES: Record<string, string> = {
  we: "Ton", ws: "Nan", ww: "Shaa", wn: "Pei", dr: "Chun", dg: "Hatsu",
};

function svgFile(k: TileKind): string | null {
  if (k[0] === "m") return `Man${k[1]}`;
  if (k[0] === "p") return `Pin${k[1]}`;
  if (k[0] === "s") return `Sou${k[1]}`;
  return SVG_FILES[k] ?? null;
}

const FLOWER_CHARS = ["梅", "蘭", "菊", "竹"];
const SEASON_CHARS = ["春", "夏", "秋", "冬"];
const BONUS_COLORS = ["#c0392b", "#7b3fa0", "#d4880f", "#1d7a4a"];

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function baseCanvas() {
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d")!;
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, "#fbf7ec");
  g.addColorStop(1, "#efe7d2");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  return { c, ctx };
}

function drawWhiteDragon(ctx: CanvasRenderingContext2D) {
  ctx.strokeStyle = "#2b5fa8";
  ctx.lineWidth = 14;
  ctx.strokeRect(62, 72, W - 124, H - 144);
  ctx.lineWidth = 5;
  ctx.strokeRect(86, 96, W - 172, H - 192);
}

function drawBonus(ctx: CanvasRenderingContext2D, k: TileKind) {
  const n = Number(k[1]) - 1;
  const isFlower = k[0] === "f";
  const color = BONUS_COLORS[n];
  ctx.fillStyle = color;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `170px "Ma Shan Zheng", "Kaiti SC", "STKaiti", serif`;
  ctx.fillText((isFlower ? FLOWER_CHARS : SEASON_CHARS)[n], W / 2, H / 2 + 20);
  ctx.font = `800 64px "Fraunces", Georgia, serif`;
  ctx.textAlign = "left";
  ctx.fillText(String(n + 1), 30, 62);
  // small blossom / sun mark in the opposite corner
  ctx.beginPath();
  if (isFlower) {
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      ctx.moveTo(W - 50, 52);
      ctx.arc(W - 50 + Math.cos(a) * 14, 52 + Math.sin(a) * 14, 11, 0, Math.PI * 2);
    }
  } else {
    ctx.arc(W - 50, 52, 18, 0, Math.PI * 2);
  }
  ctx.globalAlpha = 0.7;
  ctx.fill();
  ctx.globalAlpha = 1;
}

export interface TileArt {
  textures: Map<TileKind, THREE.Texture>;
  urls: Map<TileKind, string>;
}

let artPromise: Promise<TileArt> | null = null;

/** Render every tile face once; shared by the 3D table and the 2D HUD. */
export function loadTileArt(): Promise<TileArt> {
  artPromise ??= (async () => {
    await Promise.all([
      document.fonts.load(`170px "Ma Shan Zheng"`, "梅蘭菊竹春夏秋冬"),
      document.fonts.load(`800 64px "Fraunces"`, "1234"),
    ]).catch(() => {});
    const textures = new Map<TileKind, THREE.Texture>();
    const urls = new Map<TileKind, string>();
    await Promise.all(
      [...KINDS, ...BONUS].map(async (k) => {
        const { c, ctx } = baseCanvas();
        const file = svgFile(k);
        if (file) {
          const img = await loadImage(`/tiles/${file}.svg`);
          ctx.drawImage(img, 0, 0, W, H);
        } else if (k === "dw") {
          drawWhiteDragon(ctx);
        } else {
          drawBonus(ctx, k);
        }
        const tex = new THREE.CanvasTexture(c);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = 8;
        textures.set(k, tex);
        urls.set(k, c.toDataURL("image/png"));
      }),
    );
    return { textures, urls };
  })();
  return artPromise;
}

/** Soft felt texture with a little noise so the table doesn't look flat. */
export function feltTexture(): THREE.Texture {
  const c = document.createElement("canvas");
  c.width = c.height = 512;
  const ctx = c.getContext("2d")!;
  const g = ctx.createRadialGradient(256, 256, 40, 256, 256, 360);
  g.addColorStop(0, "#1f4a3b");
  g.addColorStop(1, "#0e261e");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);
  const img = ctx.getImageData(0, 0, 512, 512);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (Math.random() - 0.5) * 12;
    img.data[i] += n;
    img.data[i + 1] += n;
    img.data[i + 2] += n;
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
