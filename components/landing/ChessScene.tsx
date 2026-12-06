"use client";

import { ContactShadows, Environment, Lightformer, Sparkles } from "@react-three/drei";
import { Canvas, useFrame } from "@react-three/fiber";
import type { MotionValue } from "motion/react";
import { useMemo, useRef } from "react";
import * as THREE from "three";

/**
 * The landing page's 3D chessboard. Every piece is built in code (turned lathe
 * profiles, an extruded knight, gold inlays), so there are no model files to
 * download or license.
 * `progress` (0..1, from scrolling) moves the camera and plays an opening.
 */

type Kind = "p" | "n" | "b" | "r" | "q" | "k";

const v = (x: number, y: number) => new THREE.Vector2(x, y);
type Pt = [number, number];

/** A smooth turned profile through the points (close pairs keep an edge crisp). */
const turned = (pts: Pt[]) => new THREE.SplineCurve(pts.map(([x, y]) => v(x, y))).getPoints(Math.max(48, pts.length * 6));

// Shared Staunton foot: a wide stepped base with a waist
const BASE: Pt[] = [
  [0, 0], [0.36, 0], [0.372, 0.02], [0.365, 0.05], [0.335, 0.068], [0.34, 0.095], [0.3, 0.122], [0.262, 0.15], [0.25, 0.18],
];

const PROFILES: Record<Exclude<Kind, "n">, Pt[]> = {
  p: [...BASE, [0.2, 0.22], [0.155, 0.28], [0.13, 0.34], [0.126, 0.37], [0.2, 0.392], [0.205, 0.41], [0.15, 0.43], [0.09, 0.45], [0, 0.455]],
  b: [...BASE, [0.2, 0.24], [0.14, 0.36], [0.112, 0.5], [0.106, 0.58], [0.19, 0.606], [0.196, 0.632], [0.12, 0.656], [0, 0.664]],
  r: [...BASE, [0.235, 0.24], [0.205, 0.4], [0.195, 0.58], [0.2, 0.635], [0.27, 0.675], [0.282, 0.715], [0.275, 0.79], [0.225, 0.795], [0.222, 0.765], [0, 0.765]],
  q: [...BASE, [0.22, 0.24], [0.152, 0.4], [0.114, 0.62], [0.108, 0.74], [0.198, 0.774], [0.205, 0.8], [0.13, 0.826], [0.16, 0.9], [0.235, 1.01], [0.224, 1.04], [0.12, 1.0], [0, 1.0]],
  k: [...BASE, [0.222, 0.24], [0.152, 0.42], [0.12, 0.66], [0.116, 0.8], [0.21, 0.836], [0.216, 0.862], [0.14, 0.888], [0.168, 0.96], [0.228, 1.075], [0.2, 1.105], [0.1, 1.118], [0.08, 1.15], [0, 1.15]],
};

// Height and radius of each piece's gold collar band
const COLLAR: Partial<Record<Kind, [number, number]>> = { p: [0.401, 0.203], b: [0.619, 0.193], q: [0.787, 0.202], k: [0.849, 0.213] };

function knightShape() {
  // Horse head in profile, facing +x: chest, muzzle, ears and a flowing mane
  const s = new THREE.Shape();
  s.moveTo(-0.22, 0.16);
  s.lineTo(0.22, 0.16);
  s.splineThru([v(0.17, 0.3), v(0.19, 0.42), v(0.28, 0.52), v(0.36, 0.6), v(0.35, 0.665), v(0.29, 0.71), v(0.2, 0.75), v(0.13, 0.8)]);
  s.lineTo(0.1, 0.93);
  s.lineTo(0.03, 0.85);
  s.lineTo(-0.02, 0.91);
  s.splineThru([v(-0.09, 0.84), v(-0.18, 0.74), v(-0.25, 0.56), v(-0.26, 0.36), v(-0.22, 0.16)]);
  return s;
}

function useGeometries() {
  return useMemo(() => {
    const lathe = (pts: Pt[]) => new THREE.LatheGeometry(turned(pts), 64);
    const knightHead = new THREE.ExtrudeGeometry(knightShape(), {
      depth: 0.2,
      bevelEnabled: true,
      bevelThickness: 0.07,
      bevelSize: 0.05,
      bevelSegments: 6,
      curveSegments: 28,
    });
    knightHead.translate(0, 0, -0.1);
    return {
      p: lathe(PROFILES.p),
      r: lathe(PROFILES.r),
      b: lathe(PROFILES.b),
      q: lathe(PROFILES.q),
      k: lathe(PROFILES.k),
      nBase: lathe([...BASE, [0.24, 0.2], [0, 0.205]]),
      knightHead,
      sphere: new THREE.SphereGeometry(1, 40, 28),
      box: new THREE.BoxGeometry(1, 1, 1),
      ring: new THREE.TorusGeometry(1, 0.045, 12, 64),
    };
  }, []);
}

type Geos = ReturnType<typeof useGeometries>;
interface Mats {
  body: THREE.Material;
  gold: THREE.Material;
  eye: THREE.Material;
}

function Ring({ geos, gold, y, r }: { geos: Geos; gold: THREE.Material; y: number; r: number }) {
  return <mesh geometry={geos.ring} material={gold} position={[0, y, 0]} rotation-x={Math.PI / 2} scale={[r, r, r * 0.6]} castShadow />;
}

function PieceMesh({ kind, geos, mats }: { kind: Kind; geos: Geos; mats: Mats }) {
  const body = { castShadow: true, receiveShadow: true, material: mats.body };
  const gold = { castShadow: true, material: mats.gold };
  const collar = COLLAR[kind];
  const rings = (
    <>
      <Ring geos={geos} gold={mats.gold} y={0.082} r={0.338} />
      {collar && <Ring geos={geos} gold={mats.gold} y={collar[0]} r={collar[1]} />}
    </>
  );
  switch (kind) {
    case "p":
      return (
        <>
          <mesh geometry={geos.p} {...body} />
          <mesh geometry={geos.sphere} position={[0, 0.585, 0]} scale={0.152} {...body} />
          {rings}
        </>
      );
    case "b":
      return (
        <>
          <mesh geometry={geos.b} {...body} />
          <mesh geometry={geos.sphere} position={[0, 0.85, 0]} scale={[0.16, 0.23, 0.16]} {...body} />
          {/* the mitre's slit, inlaid in gold */}
          <mesh geometry={geos.box} position={[0.118, 0.9, 0]} rotation-z={-0.62} scale={[0.026, 0.2, 0.09]} {...gold} />
          <mesh geometry={geos.sphere} position={[0, 1.105, 0]} scale={0.05} {...gold} />
          {rings}
        </>
      );
    case "r":
      return (
        <>
          <mesh geometry={geos.r} {...body} />
          {[0, 1, 2, 3, 4, 5].map((i) => {
            const a = (i / 6) * Math.PI * 2;
            return (
              <mesh
                key={i}
                geometry={geos.box}
                position={[Math.cos(a) * 0.235, 0.84, Math.sin(a) * 0.235]}
                rotation-y={-a}
                scale={[0.085, 0.11, 0.15]}
                {...body}
              />
            );
          })}
          <Ring geos={geos} gold={mats.gold} y={0.082} r={0.338} />
          <Ring geos={geos} gold={mats.gold} y={0.655} r={0.235} />
        </>
      );
    case "q":
      return (
        <>
          <mesh geometry={geos.q} {...body} />
          {Array.from({ length: 10 }, (_, i) => {
            const a = (i / 10) * Math.PI * 2;
            return <mesh key={i} geometry={geos.sphere} position={[Math.cos(a) * 0.222, 1.06, Math.sin(a) * 0.222]} scale={0.034} {...gold} />;
          })}
          <mesh geometry={geos.sphere} position={[0, 1.07, 0]} scale={0.075} {...gold} />
          {rings}
        </>
      );
    case "k":
      return (
        <>
          <mesh geometry={geos.k} {...body} />
          <mesh geometry={geos.box} position={[0, 1.27, 0]} scale={[0.065, 0.26, 0.065]} {...gold} />
          <mesh geometry={geos.box} position={[0, 1.3, 0]} scale={[0.2, 0.065, 0.065]} {...gold} />
          {rings}
        </>
      );
    case "n":
      return (
        <>
          <mesh geometry={geos.nBase} {...body} />
          <mesh geometry={geos.knightHead} {...body} />
          {[-1, 1].map((side) => (
            <mesh key={side} geometry={geos.sphere} position={[0.16, 0.7, side * 0.175]} scale={0.028} material={mats.eye} />
          ))}
          <Ring geos={geos} gold={mats.gold} y={0.082} r={0.338} />
          <Ring geos={geos} gold={mats.gold} y={0.19} r={0.25} />
        </>
      );
  }
}

/** Fine wood grain drawn on a canvas, so there are no image files. */
function grainTexture(base: string, line: string) {
  const c = document.createElement("canvas");
  c.width = c.height = 512;
  const g = c.getContext("2d")!;
  g.fillStyle = base;
  g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 140; i++) {
    const y = Math.random() * 512;
    const amp = 2 + Math.random() * 6;
    const freq = 0.006 + Math.random() * 0.01;
    g.strokeStyle = line;
    g.globalAlpha = 0.05 + Math.random() * 0.12;
    g.lineWidth = 0.6 + Math.random() * 1.8;
    g.beginPath();
    for (let x = 0; x <= 512; x += 8) g.lineTo(x, y + Math.sin(x * freq + i) * amp);
    g.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

// Starting pieces with board coordinates (file 0-7 = a-h, rank 0-7 = 1-8)
const BACK: Kind[] = ["r", "n", "b", "q", "k", "b", "n", "r"];
interface Piece3D {
  id: string;
  kind: Kind;
  white: boolean;
  square: [number, number];
}
const START: Piece3D[] = [];
BACK.forEach((k, f) => {
  START.push({ id: `w${k}${f}`, kind: k, white: true, square: [f, 0] });
  START.push({ id: `wp${f}`, kind: "p", white: true, square: [f, 1] });
  START.push({ id: `bp${f}`, kind: "p", white: false, square: [f, 6] });
  START.push({ id: `b${k}${f}`, kind: k, white: false, square: [f, 7] });
});

const sq = (s: string): [number, number] => [s.charCodeAt(0) - 97, Number(s[1]) - 1];
/** An Italian Game, played out as you scroll: [from, to, progress window]. */
const MOVES: [string, string, number, number][] = [
  ["e2", "e4", 0.06, 0.14],
  ["e7", "e5", 0.15, 0.23],
  ["g1", "f3", 0.25, 0.33],
  ["b8", "c6", 0.35, 0.43],
  ["f1", "c4", 0.46, 0.54],
  ["f8", "c5", 0.56, 0.64],
  ["e1", "g1", 0.7, 0.78],
];

const toWorld = ([f, r]: [number, number]) => new THREE.Vector3(f - 3.5, 0, 3.5 - r);

/** Where each piece is at a given scroll progress (moves interpolate with a little hop). */
function layout(p: number) {
  const pos = new Map(START.map((pc) => [pc.id, toWorld(pc.square)]));
  const at = new Map(START.map((pc) => [`${pc.square[0]}${pc.square[1]}`, pc.id]));
  const lift = new Map<string, number>();
  for (const [from, to, a, b] of MOVES) {
    const t = THREE.MathUtils.smootherstep(p, a, b);
    const move = (fromSq: [number, number], toSq: [number, number]) => {
      const id = at.get(`${fromSq[0]}${fromSq[1]}`);
      if (!id) return;
      pos.set(id, toWorld(fromSq).lerp(toWorld(toSq), t));
      lift.set(id, Math.sin(t * Math.PI) * 0.55);
      if (t >= 1) {
        at.delete(`${fromSq[0]}${fromSq[1]}`);
        at.set(`${toSq[0]}${toSq[1]}`, id);
      }
    };
    move(sq(from), sq(to));
    if (from === "e1" && to === "g1") move(sq("h1"), sq("f1")); // castling moves the rook too
    if (t < 1) break; // later moves haven't started yet
  }
  return { pos, lift };
}

// Camera stops along the scroll: [camera position, look-at point]
const SHOTS: [THREE.Vector3, THREE.Vector3][] = [
  [new THREE.Vector3(7.4, 4.6, 9.2), new THREE.Vector3(0.6, -0.2, 0.2)],
  [new THREE.Vector3(-6.2, 5.2, 5.6), new THREE.Vector3(0, 0, 0)],
  [new THREE.Vector3(-1.5, 7.5, -7.5), new THREE.Vector3(0, 0, 0.5)],
  [new THREE.Vector3(0, 12.5, 0.6), new THREE.Vector3(0, 0, 0)],
];

function Rig({ progress, still }: { progress: MotionValue<number>; still: boolean }) {
  const look = useRef(new THREE.Vector3(0.6, -0.2, 0.2));
  useFrame(({ camera, clock }, dt) => {
    const p = progress.get() * (SHOTS.length - 1);
    const i = Math.min(SHOTS.length - 2, Math.floor(p));
    const t = THREE.MathUtils.smootherstep(p - i, 0, 1);
    const target = SHOTS[i][0].clone().lerp(SHOTS[i + 1][0], t);
    const lookAt = SHOTS[i][1].clone().lerp(SHOTS[i + 1][1], t);
    if (!still) target.x += Math.sin(clock.elapsedTime * 0.25) * 0.35 * (1 - progress.get());
    const k = still ? 1 : 1 - Math.exp(-5 * dt);
    camera.position.lerp(target, k);
    look.current.lerp(lookAt, k);
    camera.lookAt(look.current);
  });
  return null;
}

function Pieces({ progress, geos }: { progress: MotionValue<number>; geos: Geos }) {
  const refs = useRef(new Map<string, THREE.Group>());
  const mats = useMemo(() => {
    const gold = new THREE.MeshPhysicalMaterial({ color: "#e4b65a", metalness: 1, roughness: 0.2, clearcoat: 0.6 });
    return {
      white: {
        body: new THREE.MeshPhysicalMaterial({
          color: "#f4ecd9",
          roughness: 0.22,
          clearcoat: 1,
          clearcoatRoughness: 0.06,
          sheen: 0.35,
          sheenColor: new THREE.Color("#fff3d6"),
          sheenRoughness: 0.4,
        }),
        gold,
        eye: new THREE.MeshStandardMaterial({ color: "#1a1410", roughness: 0.2 }),
      },
      black: {
        body: new THREE.MeshPhysicalMaterial({ color: "#121416", roughness: 0.16, metalness: 0.12, clearcoat: 1, clearcoatRoughness: 0.04 }),
        gold,
        eye: gold,
      },
    };
  }, []);

  useFrame(() => {
    const { pos, lift } = layout(progress.get());
    refs.current.forEach((g, id) => {
      const p = pos.get(id);
      if (p) g.position.set(p.x, (lift.get(id) ?? 0) + 0.06, p.z);
    });
  });

  return (
    <>
      {START.map((pc) => (
        <group
          key={pc.id}
          ref={(g) => {
            if (g) refs.current.set(pc.id, g);
            else refs.current.delete(pc.id);
          }}
          position={toWorld(pc.square)}
          // Knights look half-forward, so the camera sees the head in profile
          rotation={[0, pc.kind === "n" ? (pc.white ? Math.PI / 4 : (-3 * Math.PI) / 4) : 0, 0]}
        >
          <PieceMesh kind={pc.kind} geos={geos} mats={pc.white ? mats.white : mats.black} />
        </group>
      ))}
    </>
  );
}

function BoardMesh({ geos }: { geos: Geos }) {
  const { light, dark, wood, gold } = useMemo(() => {
    const maple = grainTexture("#e6dcc4", "#9c8058");
    const green = grainTexture("#3f6d55", "#16301f");
    const walnut = grainTexture("#2a1a0f", "#0c0704");
    walnut.repeat.set(3, 3);
    const polished = { roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.3 };
    return {
      light: new THREE.MeshPhysicalMaterial({ map: maple, ...polished }),
      dark: new THREE.MeshPhysicalMaterial({ map: green, ...polished }),
      wood: new THREE.MeshPhysicalMaterial({ map: walnut, roughness: 0.42, clearcoat: 0.7, clearcoatRoughness: 0.2 }),
      gold: new THREE.MeshPhysicalMaterial({ color: "#d9ab4f", metalness: 1, roughness: 0.22, clearcoat: 0.5 }),
    };
  }, []);
  return (
    <group>
      {Array.from({ length: 64 }, (_, i) => {
        const f = i % 8;
        const r = Math.floor(i / 8);
        return (
          <mesh
            key={i}
            geometry={geos.box}
            material={(f + r) % 2 === 1 ? light : dark}
            position={[f - 3.5, -0.05, 3.5 - r]}
            rotation-y={(f * 7 + r * 3) % 4 === 0 ? Math.PI / 2 : 0}
            scale={[1, 0.12, 1]}
            receiveShadow
          />
        );
      })}
      <mesh geometry={geos.box} material={gold} position={[0, -0.09, 0]} scale={[8.16, 0.14, 8.16]} receiveShadow />
      <mesh geometry={geos.box} material={wood} position={[0, -0.22, 0]} scale={[9, 0.3, 9]} receiveShadow castShadow />
    </group>
  );
}

export default function ChessScene({ progress, still = false }: { progress: MotionValue<number>; still?: boolean }) {
  return (
    <Canvas
      shadows="percentage"
      dpr={[1, 1.75]}
      camera={{ position: [7.4, 4.6, 9.2], fov: 36 }}
      gl={{ alpha: true, antialias: true }}
      style={{ background: "transparent" }}
    >
      <Scene progress={progress} still={still} />
    </Canvas>
  );
}

function Scene({ progress, still }: { progress: MotionValue<number>; still: boolean }) {
  const geos = useGeometries();
  return (
    <>
      <ambientLight intensity={0.25} />
      <directionalLight
        position={[5, 9, 4]}
        intensity={2.4}
        color="#ffe2b8"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-6}
        shadow-camera-right={6}
        shadow-camera-top={6}
        shadow-camera-bottom={-6}
        shadow-bias={-0.0004}
      />
      {/* cool rim light from behind, so dark pieces read against a dark page */}
      <directionalLight position={[-4, 5, -8]} intensity={1.4} color="#d5ecff" />
      <pointLight position={[-6, 3, -5]} intensity={40} color="#3f9459" distance={20} />
      <pointLight position={[6, 2, -6]} intensity={25} color="#dcaa48" distance={18} />
      <Environment resolution={256} frames={1}>
        <Lightformer form="rect" intensity={2.5} color="#fff3dd" position={[0, 6, 0]} rotation-x={Math.PI / 2} scale={[10, 10, 1]} />
        <Lightformer form="rect" intensity={1.2} color="#dcaa48" position={[-6, 2, 2]} rotation-y={Math.PI / 2} scale={[6, 3, 1]} />
        <Lightformer form="rect" intensity={0.9} color="#7fd19b" position={[6, 2, -2]} rotation-y={-Math.PI / 2} scale={[6, 3, 1]} />
        <Lightformer form="ring" intensity={1} color="#ffffff" position={[2, 4, 7]} scale={1.6} />
      </Environment>
      <BoardMesh geos={geos} />
      <Pieces progress={progress} geos={geos} />
      <ContactShadows position={[0, -0.38, 0]} opacity={0.6} scale={16} blur={2.6} far={3} />
      {!still && <Sparkles count={45} scale={[11, 3.5, 11]} position={[0, 1.6, 0]} size={2.4} speed={0.25} opacity={0.55} color="#f1cd76" />}
      <Rig progress={progress} still={still} />
    </>
  );
}
