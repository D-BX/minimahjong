import { animated, useSpring } from "@react-spring/three";
import type { TileKind } from "@mm/shared";
import { memo, useEffect, useRef } from "react";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { TD, TH, TW, type Placement } from "./layout";

// Shared geometry/materials: one ivory front, one jade back, one face plane per kind.
const FRONT_DEPTH = TD * 0.64;
const BACK_DEPTH = TD * 0.42;
const frontGeo = new RoundedBoxGeometry(TW, TH, FRONT_DEPTH, 4, 0.09);
const backGeo = new RoundedBoxGeometry(TW * 0.995, TH * 0.995, BACK_DEPTH, 4, 0.09);
const faceGeo = new THREE.PlaneGeometry(TW * 0.86, TH * 0.88);

const ivory = new THREE.MeshStandardMaterial({ color: "#f4ecd6", roughness: 0.32, metalness: 0 });
const ivoryGlow = new THREE.MeshStandardMaterial({
  color: "#fff4d0",
  roughness: 0.3,
  emissive: new THREE.Color("#ffbf3f"),
  emissiveIntensity: 0.35,
});
const ivoryMark = new THREE.MeshStandardMaterial({
  color: "#dff3ff",
  roughness: 0.3,
  emissive: new THREE.Color("#3fa9ff"),
  emissiveIntensity: 0.45,
});
const jade = new THREE.MeshStandardMaterial({ color: "#1d6b50", roughness: 0.28, metalness: 0.05 });

type Tone = "plain" | "glow" | "mark";
const TONES: Record<Tone, { color: string; emissive: string; intensity: number }> = {
  plain: { color: "#ffffff", emissive: "#000000", intensity: 0 },
  glow: { color: "#fff1c9", emissive: "#ffb43f", intensity: 0.22 },
  mark: { color: "#cfe9ff", emissive: "#2f8fff", intensity: 0.3 },
};

const faceMats = new Map<string, THREE.Material>();
function faceMaterial(kind: TileKind, tone: Tone, textures: Map<TileKind, THREE.Texture>) {
  const key = `${kind}:${tone}`;
  let m = faceMats.get(key);
  if (!m) {
    const t = TONES[tone];
    m = new THREE.MeshStandardMaterial({
      map: textures.get(kind),
      roughness: 0.3,
      color: t.color,
      emissive: new THREE.Color(t.emissive),
      emissiveIntensity: t.intensity,
    });
    faceMats.set(key, m);
  }
  return m;
}

interface Props {
  p: Placement;
  textures: Map<TileKind, THREE.Texture>;
  onHover?: (id: number | null) => void;
  onPick?: (id: number) => void;
}

export const Tile3D = memo(function Tile3D({ p, textures, onHover, onPick }: Props) {
  // only the first flight (the deal) is delayed; later moves start immediately
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
  }, []);
  const spring = useSpring({
    from: { position: p.spawn ?? p.pos, rotation: p.rot, scale: p.scale },
    to: { position: p.pos, rotation: p.rot, scale: p.scale },
    delay: mounted.current ? 0 : p.delay,
    config: { tension: 210, friction: 24 },
  });

  const interactive = p.handId !== undefined;
  const tone: Tone = p.glow ? "glow" : p.mark ? "mark" : "plain";
  return (
    <animated.group
      position={spring.position as unknown as Vec3Like}
      rotation={spring.rotation as unknown as Vec3Like}
      rotation-order="YXZ"
      scale={spring.scale}
      onPointerOver={interactive ? (e) => (e.stopPropagation(), onHover?.(p.handId!)) : undefined}
      onPointerOut={interactive ? () => onHover?.(null) : undefined}
      onClick={interactive ? (e) => (e.stopPropagation(), onPick?.(p.handId!)) : undefined}
    >
      <mesh
        geometry={frontGeo}
        material={p.glow ? ivoryGlow : p.mark ? ivoryMark : ivory}
        position={[0, 0, TD / 2 - FRONT_DEPTH / 2]}
        castShadow
        receiveShadow
      />
      <mesh geometry={backGeo} material={jade} position={[0, 0, -TD / 2 + BACK_DEPTH / 2]} castShadow receiveShadow />
      {p.kind && <mesh geometry={faceGeo} material={faceMaterial(p.kind, tone, textures)} position={[0, 0, TD / 2 + 0.003]} />}
    </animated.group>
  );
}, same);

type Vec3Like = [number, number, number];

function same(a: Props, b: Props) {
  const x = a.p;
  const y = b.p;
  return (
    a.onPick === b.onPick &&
    a.onHover === b.onHover &&
    x.kind === y.kind &&
    x.glow === y.glow &&
    x.mark === y.mark &&
    x.scale === y.scale &&
    x.handId === y.handId &&
    x.pos.every((v, i) => v === y.pos[i]) &&
    x.rot.every((v, i) => v === y.rot[i])
  );
}
