import { ContactShadows, Environment, Lightformer, OrbitControls } from "@react-three/drei";
import { Canvas, useThree } from "@react-three/fiber";
import type { GameView, TileKind } from "@mm/shared";
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { layoutTable, relSeat } from "./layout";
import { feltTexture } from "./textures";
import { Tile3D } from "./Tile3D";

const TABLE = 24;
const WIND_CHARS = ["東", "南", "西", "北"];

interface Props {
  game: GameView;
  viewer: number;
  ownSeat: number | null;
  textures: Map<TileKind, THREE.Texture>;
  selected: number | null;
  hovered: number | null;
  hints: boolean;
  onHover: (id: number | null) => void;
  onPick: (id: number) => void;
}

export function Table3D(props: Props) {
  return (
    <Canvas shadows dpr={[1, 2]} camera={{ fov: 38, position: [0, 22, 21] }} gl={{ antialias: true }}>
      <color attach="background" args={["#0b1210"]} />
      <ResponsiveCamera />
      <Lights />
      <TableBody />
      <CenterPlaque game={props.game} viewer={props.viewer} />
      <Tiles {...props} />
      <ContactShadows position={[0, 0.01, 0]} scale={TABLE} blur={2.4} opacity={0.45} far={4} resolution={1024} />
      <OrbitControls
        target={[0, 0, 3.6]}
        makeDefault
        enablePan={false}
        minPolarAngle={0.15}
        maxPolarAngle={1.15}
        minAzimuthAngle={-0.7}
        maxAzimuthAngle={0.7}
        enableDamping
      />
    </Canvas>
  );
}

function Tiles({ game, viewer, ownSeat, textures, selected, hovered, hints, onHover, onPick }: Props) {
  const placements = useMemo(
    () => layoutTable(game, viewer, ownSeat, selected, hovered, hints),
    [game, viewer, ownSeat, selected, hovered, hints],
  );
  return (
    <>
      {placements.map((p) => (
        <Tile3D key={p.key} p={p} textures={textures} onHover={onHover} onPick={onPick} />
      ))}
    </>
  );
}

/** Pull the camera back on narrow (portrait) screens so the whole table fits. */
function ResponsiveCamera() {
  const { camera, size, controls } = useThree();
  useEffect(() => {
    const aspect = size.width / size.height;
    const k = Math.max(1, 1.55 / aspect);
    camera.position.set(0, 23 * k, 23.5 * k);
    camera.lookAt(0, 0, 3.6);
    const c = controls as unknown as { minDistance: number; maxDistance: number } | null;
    if (c) {
      c.minDistance = 16 * k;
      c.maxDistance = 45 * k;
    }
  }, [camera, size, controls]);
  return null;
}

function Lights() {
  return (
    <>
      <ambientLight intensity={0.22} />
      <hemisphereLight args={["#fff2dc", "#1a2620", 0.35]} />
      <directionalLight
        position={[7, 20, 10]}
        intensity={1.15}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-15}
        shadow-camera-right={15}
        shadow-camera-top={15}
        shadow-camera-bottom={-15}
        shadow-bias={-0.0004}
      />
      {/* parlour lamp: a warm pool of light over the discards */}
      <spotLight
        position={[0, 16, 1]}
        angle={0.5}
        penumbra={0.85}
        intensity={420}
        decay={2}
        color="#ffe2b3"
        castShadow={false}
      />
      <Environment resolution={256}>
        <Lightformer form="rect" intensity={2} position={[0, 10, 0]} rotation-x={Math.PI / 2} scale={[20, 20, 1]} />
        <Lightformer form="rect" intensity={1} color="#ffe2b0" position={[-10, 5, 10]} scale={[10, 4, 1]} />
        <Lightformer form="rect" intensity={0.8} color="#b0d8ff" position={[10, 5, -10]} scale={[10, 4, 1]} />
      </Environment>
    </>
  );
}

function TableBody() {
  const felt = useMemo(feltTexture, []);
  const wood = useMemo(
    () => new THREE.MeshStandardMaterial({ color: "#4a2a17", roughness: 0.45, metalness: 0.1 }),
    [],
  );
  const half = TABLE / 2;
  const rim = 0.9;
  return (
    <group>
      <mesh position={[0, -0.2, 0]} receiveShadow>
        <boxGeometry args={[TABLE, 0.4, TABLE]} />
        <meshStandardMaterial map={felt} roughness={0.95} />
      </mesh>
      {[0, 1, 2, 3].map((i) => (
        <mesh
          key={i}
          material={wood}
          rotation-y={(i * Math.PI) / 2}
          position={[Math.sin((i * Math.PI) / 2) * (half + rim / 2), 0.05, Math.cos((i * Math.PI) / 2) * (half + rim / 2)]}
          castShadow
          receiveShadow
        >
          <boxGeometry args={[TABLE + rim * 2, 0.9, rim]} />
        </mesh>
      ))}
      <mesh position={[0, -1.4, 0]} material={wood}>
        <boxGeometry args={[TABLE + rim * 2, 2, TABLE + rim * 2]} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[0, -2.5, 0]} receiveShadow>
        <planeGeometry args={[200, 200]} />
        <meshStandardMaterial color="#120c09" roughness={1} />
      </mesh>
    </group>
  );
}

/** Lacquered centre piece: prevailing wind, each seat's wind, and whose turn it is. */
function CenterPlaque({ game, viewer }: { game: GameView; viewer: number }) {
  const winds = game.players.map((p) => p.wind).join();
  const texture = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 512;
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "#2b1410";
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = "#d9b25f";
    ctx.lineWidth = 8;
    ctx.strokeRect(18, 18, 476, 476);
    ctx.lineWidth = 2;
    ctx.strokeRect(34, 34, 444, 444);
    ctx.fillStyle = "#d9b25f";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `200px "Ma Shan Zheng", "Kaiti SC", serif`;
    ctx.fillText(WIND_CHARS[game.prevailing], 256, 266);
    game.players.forEach((p, seat) => {
      const rel = relSeat(seat, viewer);
      const active = seat === game.turn && game.phase !== "ended";
      ctx.save();
      ctx.translate(256, 256);
      ctx.rotate((-rel * Math.PI) / 2);
      if (active) {
        ctx.fillStyle = "#e0482f";
        ctx.shadowColor = "#ff6a3d";
        ctx.shadowBlur = 24;
        ctx.fillRect(-150, 196, 300, 16);
        ctx.shadowBlur = 0;
      }
      ctx.fillStyle = active ? "#ffd37a" : "#b8955a";
      ctx.font = `72px "Ma Shan Zheng", "Kaiti SC", serif`;
      ctx.fillText(WIND_CHARS[p.wind], 0, 150);
      ctx.restore();
    });
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, [game.prevailing, game.turn, game.phase, winds, viewer]);

  useEffect(() => () => texture.dispose(), [texture]);

  return (
    <group position={[0, 0.06, 0]}>
      <mesh castShadow receiveShadow>
        <boxGeometry args={[3.6, 0.12, 3.6]} />
        <meshStandardMaterial color="#2b1410" roughness={0.25} metalness={0.2} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.062, 0]}>
        <planeGeometry args={[3.6, 3.6]} />
        <meshStandardMaterial map={texture} roughness={0.25} metalness={0.15} />
      </mesh>
    </group>
  );
}
