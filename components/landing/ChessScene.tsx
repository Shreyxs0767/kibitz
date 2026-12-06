"use client";

import { ContactShadows, Environment, Lightformer } from "@react-three/drei";
import { Canvas, useFrame } from "@react-three/fiber";
import type { MotionValue } from "motion/react";
import { useMemo, useRef } from "react";
import * as THREE from "three";

/**
 * The landing page's 3D chessboard. Every piece is built in code (lathe and
 * extrude shapes), so there are no model files to download or license.
 * `progress` (0..1, from scrolling) moves the camera and plays an opening.
 */

type Kind = "p" | "n" | "b" | "r" | "q" | "k";

const v = (x: number, y: number) => new THREE.Vector2(x, y);

// Shared foot: a stepped round base
const BASE = [v(0, 0), v(0.34, 0), v(0.35, 0.05), v(0.32, 0.08), v(0.33, 0.1), v(0.27, 0.13), v(0.25, 0.16)];

const PROFILES: Record<Exclude<Kind, "n">, THREE.Vector2[]> = {
  p: [...BASE, v(0.15, 0.36), v(0.21, 0.4), v(0.21, 0.43), v(0.1, 0.46), v(0, 0.46)],
  r: [...BASE, v(0.21, 0.24), v(0.19, 0.62), v(0.27, 0.68), v(0.27, 0.86), v(0.2, 0.86), v(0.2, 0.8), v(0, 0.8)],
  b: [...BASE, v(0.12, 0.6), v(0.19, 0.63), v(0.19, 0.66), v(0.1, 0.69), v(0, 0.69)],
  q: [...BASE, v(0.11, 0.78), v(0.2, 0.82), v(0.2, 0.85), v(0.12, 0.88), v(0.24, 1.05), v(0.18, 1.07), v(0, 1.02)],
  k: [...BASE, v(0.12, 0.84), v(0.21, 0.88), v(0.21, 0.91), v(0.13, 0.94), v(0.22, 1.1), v(0.16, 1.13), v(0, 1.12)],
};

function knightShape() {
  // Horse head in profile: smooth curves for the muzzle and mane, straight cuts for the ears
  const s = new THREE.Shape();
  s.moveTo(-0.2, 0.15);
  s.lineTo(0.2, 0.15);
  s.splineThru([v(0.15, 0.32), v(0.24, 0.5), v(0.32, 0.6), v(0.31, 0.69), v(0.22, 0.73), v(0.11, 0.71)]);
  s.lineTo(0.05, 0.86);
  s.lineTo(-0.02, 0.8);
  s.lineTo(-0.08, 0.92);
  s.splineThru([v(-0.17, 0.83), v(-0.25, 0.62), v(-0.24, 0.38), v(-0.2, 0.15)]);
  return s;
}

function useGeometries() {
  return useMemo(() => {
    const lathe = (pts: THREE.Vector2[]) => new THREE.LatheGeometry(pts, 48);
    const knightHead = new THREE.ExtrudeGeometry(knightShape(), {
      depth: 0.2,
      bevelEnabled: true,
      bevelThickness: 0.06,
      bevelSize: 0.045,
      bevelSegments: 5,
    });
    knightHead.translate(0, 0, -0.1);
    return {
      p: lathe(PROFILES.p),
      r: lathe(PROFILES.r),
      b: lathe(PROFILES.b),
      q: lathe(PROFILES.q),
      k: lathe(PROFILES.k),
      nBase: lathe([...BASE, v(0.22, 0.2), v(0, 0.2)]),
      knightHead,
      sphere: new THREE.SphereGeometry(1, 32, 24),
      box: new THREE.BoxGeometry(1, 1, 1),
    };
  }, []);
}

type Geos = ReturnType<typeof useGeometries>;

function PieceMesh({ kind, geos, material }: { kind: Kind; geos: Geos; material: THREE.Material }) {
  const shadow = { castShadow: true, receiveShadow: true, material };
  switch (kind) {
    case "p":
      return (
        <>
          <mesh geometry={geos.p} {...shadow} />
          <mesh geometry={geos.sphere} position={[0, 0.58, 0]} scale={0.15} {...shadow} />
        </>
      );
    case "b":
      return (
        <>
          <mesh geometry={geos.b} {...shadow} />
          <mesh geometry={geos.sphere} position={[0, 0.84, 0]} scale={[0.15, 0.2, 0.15]} {...shadow} />
          <mesh geometry={geos.sphere} position={[0, 1.07, 0]} scale={0.045} {...shadow} />
        </>
      );
    case "q":
      return (
        <>
          <mesh geometry={geos.q} {...shadow} />
          <mesh geometry={geos.sphere} position={[0, 1.12, 0]} scale={0.06} {...shadow} />
        </>
      );
    case "k":
      return (
        <>
          <mesh geometry={geos.k} {...shadow} />
          <mesh geometry={geos.box} position={[0, 1.25, 0]} scale={[0.06, 0.24, 0.06]} {...shadow} />
          <mesh geometry={geos.box} position={[0, 1.27, 0]} scale={[0.18, 0.06, 0.06]} {...shadow} />
        </>
      );
    case "n":
      return (
        <>
          <mesh geometry={geos.nBase} {...shadow} />
          <mesh geometry={geos.knightHead} {...shadow} />
        </>
      );
    default:
      return <mesh geometry={geos.r} {...shadow} />;
  }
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
  const ivory = useMemo(
    () => new THREE.MeshPhysicalMaterial({ color: "#efe5cf", roughness: 0.32, clearcoat: 0.7, clearcoatRoughness: 0.2, sheen: 0.3 }),
    [],
  );
  const ebony = useMemo(
    () => new THREE.MeshPhysicalMaterial({ color: "#16181a", roughness: 0.22, metalness: 0.15, clearcoat: 1, clearcoatRoughness: 0.12 }),
    [],
  );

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
          rotation={[0, pc.kind === "n" ? (pc.white ? Math.PI / 2 : -Math.PI / 2) : 0, 0]}
        >
          <PieceMesh kind={pc.kind} geos={geos} material={pc.white ? ivory : ebony} />
        </group>
      ))}
    </>
  );
}

function BoardMesh({ geos }: { geos: Geos }) {
  const light = useMemo(() => new THREE.MeshStandardMaterial({ color: "#d8d3c0", roughness: 0.55 }), []);
  const dark = useMemo(() => new THREE.MeshStandardMaterial({ color: "#3d6a53", roughness: 0.5 }), []);
  const wood = useMemo(() => new THREE.MeshStandardMaterial({ color: "#20170f", roughness: 0.6 }), []);
  const gold = useMemo(() => new THREE.MeshStandardMaterial({ color: "#d2a54b", metalness: 1, roughness: 0.28 }), []);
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
      shadows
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
      <pointLight position={[-6, 3, -5]} intensity={40} color="#3f9459" distance={20} />
      <pointLight position={[6, 2, -6]} intensity={25} color="#dcaa48" distance={18} />
      <Environment resolution={256} frames={1}>
        <Lightformer form="rect" intensity={2.5} color="#fff3dd" position={[0, 6, 0]} rotation-x={Math.PI / 2} scale={[10, 10, 1]} />
        <Lightformer form="rect" intensity={1.2} color="#dcaa48" position={[-6, 2, 2]} rotation-y={Math.PI / 2} scale={[6, 3, 1]} />
        <Lightformer form="rect" intensity={0.9} color="#7fd19b" position={[6, 2, -2]} rotation-y={-Math.PI / 2} scale={[6, 3, 1]} />
      </Environment>
      <BoardMesh geos={geos} />
      <Pieces progress={progress} geos={geos} />
      <ContactShadows position={[0, -0.38, 0]} opacity={0.6} scale={16} blur={2.6} far={3} />
      <Rig progress={progress} still={still} />
    </>
  );
}
