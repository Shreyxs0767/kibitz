"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import type { PieceType, TrackedPiece } from "@/lib/board/pieces";
import type { BoardProps } from "./Board";

const FILES = "abcdefgh";
const BOARD_TOP = 0.1;

/** Square name -> centre on the board (white at +z, a-file at -x). */
const squarePos = (sq: string) => new THREE.Vector3(FILES.indexOf(sq[0]) - 3.5, BOARD_TOP, 4.5 - Number(sq[1]));

/** Any CSS colour (hex, rgb with a slash, color-mix…) as a three.js colour plus its alpha. */
function cssColor(css: string): { color: THREE.Color; alpha: number } {
  // Let the browser resolve var(--…) first, then read the pixel back
  const probe = document.createElement("span");
  probe.style.color = css;
  document.body.appendChild(probe);
  const resolved = getComputedStyle(probe).color;
  probe.remove();
  const ctx = document.createElement("canvas").getContext("2d")!;
  ctx.fillStyle = "#000";
  ctx.fillStyle = resolved;
  ctx.fillRect(0, 0, 1, 1);
  const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
  // CSS colours are sRGB; three.js works in linear, so convert or everything looks washed out
  return { color: new THREE.Color().setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace), alpha: a / 255 };
}

/* ------------------------------------------------------------ piece models */

/** A turned shape; the profile is smoothed through a spline so pieces look turned, not faceted. */
const lathe = (pts: [number, number][]) => {
  const curve = new THREE.SplineCurve(pts.map(([r, y]) => new THREE.Vector2(r, y)));
  const smooth = curve.getPoints(pts.length * 8).map((p) => new THREE.Vector2(Math.max(0, p.x), p.y));
  return new THREE.LatheGeometry(smooth, 56);
};
// Units are squares: a base is 0.6 wide, so every piece has air around it on its square
const BASE: [number, number][] = [
  [0, 0],
  [0.3, 0],
  [0.31, 0.04],
  [0.3, 0.08],
  [0.26, 0.1],
  [0.27, 0.13],
  [0.22, 0.16],
];

type Part = { geo: THREE.BufferGeometry; at?: [number, number, number]; scale?: [number, number, number] };
const ball = (r: number, y: number, x = 0, z = 0): Part => ({ geo: new THREE.SphereGeometry(r, 32, 20), at: [x, y, z] });
// A collar: the thin ring that sits under every head, as on a Staunton set
const COLLAR = (y: number, r: number): [number, number][] => [[r, y], [r + 0.07, y + 0.02], [r + 0.07, y + 0.045], [r - 0.01, y + 0.07]];

/** Our own turned shapes in classic proportions (no downloaded models), each taller than the last. */
function pieceParts(type: PieceType): Part[] {
  switch (type) {
    case "p":
      return [{ geo: lathe([...BASE, [0.16, 0.22], [0.1, 0.4], ...COLLAR(0.42, 0.11), [0, 0.5]]) }, ball(0.15, 0.62)];
    case "r": {
      const body = lathe([...BASE, [0.2, 0.22], [0.17, 0.58], [0.22, 0.62], [0.23, 0.82], [0.17, 0.82], [0.17, 0.76], [0, 0.76]]);
      const teeth = [0, 1, 2, 3].map((i): Part => {
        const a = (i * Math.PI) / 2 + Math.PI / 4;
        return { geo: new THREE.BoxGeometry(0.1, 0.09, 0.1), at: [Math.cos(a) * 0.18, 0.86, Math.sin(a) * 0.18] };
      });
      return [{ geo: body }, ...teeth];
    }
    case "b":
      return [
        { geo: lathe([...BASE, [0.19, 0.22], [0.1, 0.64], ...COLLAR(0.66, 0.1), [0, 0.74]]) },
        { geo: new THREE.SphereGeometry(0.14, 32, 20), at: [0, 0.9, 0], scale: [1, 1.5, 1] },
        ball(0.045, 1.13),
      ];
    case "q": {
      const body = lathe([...BASE, [0.21, 0.22], [0.11, 0.78], ...COLLAR(0.8, 0.12), [0.14, 0.9], [0.23, 1.04], [0.17, 1.04], [0, 1.0]]);
      const spikes = Array.from({ length: 8 }, (_, i) => ball(0.038, 1.06, Math.cos((i * Math.PI) / 4) * 0.2, Math.sin((i * Math.PI) / 4) * 0.2));
      return [{ geo: body }, ...spikes, ball(0.07, 1.1)];
    }
    case "k":
      return [
        { geo: lathe([...BASE, [0.22, 0.22], [0.12, 0.84], ...COLLAR(0.86, 0.13), [0.15, 0.96], [0.23, 1.08], [0, 1.12]]) },
        { geo: new THREE.BoxGeometry(0.06, 0.26, 0.06), at: [0, 1.25, 0] },
        { geo: new THREE.BoxGeometry(0.2, 0.06, 0.06), at: [0, 1.28, 0] },
      ];
    case "n": {
      // A horse-head silhouette, nose towards +x, cut out and given rounded depth
      // Neck rising from the base, arched mane at the back, long muzzle at the front, two ears on top
      const pts: [number, number][] = [
        [-0.17, 0.24], [0.14, 0.24], [0.1, 0.36], [0.06, 0.48], [0.13, 0.57], [0.25, 0.66], [0.29, 0.72],
        [0.26, 0.77], [0.15, 0.79], [0.07, 0.86], [0.04, 0.97], [-0.01, 0.9], [-0.05, 0.96], [-0.09, 0.86],
        [-0.15, 0.79], [-0.19, 0.66], [-0.2, 0.5], [-0.19, 0.36],
      ];
      const s = new THREE.Shape();
      s.moveTo(...pts[0]);
      pts.slice(1).forEach((p) => s.lineTo(...p));
      const head = new THREE.ExtrudeGeometry(s, { depth: 0.08, bevelEnabled: true, bevelSize: 0.035, bevelThickness: 0.045, bevelSegments: 6, curveSegments: 4 });
      head.translate(0, 0, -0.04);
      return [{ geo: lathe([...BASE, [0.2, 0.22], [0.18, 0.27], [0, 0.28]]) }, { geo: head }];
    }
  }
}

/* ------------------------------------------------------------------ board */

/**
 * A real 3D chessboard (three.js), seen from a fixed seat at the table. Click a piece, then a square, to move.
 * Shows the same position and moves as the flat Board; arrows and move badges stay on the flat view.
 */
export function Board3D({ pieces, flipped = false, lastMove, check, input, marks, promotion, fallback }: BoardProps & { fallback: ReactNode }) {
  const host = useRef<HTMLDivElement>(null);
  const api = useRef<ReturnType<typeof buildScene> | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  // The latest props for the click handler, which lives inside the scene
  const live = useRef({ input, selected });
  useEffect(() => {
    live.current = { input, selected };
  });

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    try {
      api.current = buildScene(el, (sq) => {
        const { input: inp, selected: sel } = live.current;
        if (!inp || !sq) return setSelected(null);
        if (sel && inp.targets(sel).includes(sq)) {
          inp.onMove(sel, sq);
          setSelected(null);
        } else setSelected(inp.canMove(sq) ? sq : null);
      });
    } catch {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- no WebGL on this device: show the flat board
      setFailed(true);
    }
    return () => {
      api.current?.dispose();
      api.current = null;
    };
  }, []);

  useEffect(() => api.current?.setView(flipped), [flipped]);
  useEffect(() => api.current?.setPieces(pieces), [pieces]);
  useEffect(() => {
    const targets = input && selected ? input.targets(selected) : [];
    const occupied = new Set(pieces.map((p) => p.square));
    api.current?.setTints({
      lastMove: lastMove ? [lastMove.from, lastMove.to] : [],
      selected,
      check: check ?? null,
      marks: marks ?? [],
      targets: targets.map((t) => ({ square: t, taken: occupied.has(t) })),
    });
  }, [pieces, selected, lastMove, check, marks, input]);

  if (failed) return <>{fallback}</>;
  return (
    <div className="relative aspect-square w-full select-none overflow-hidden rounded-[6px] bg-[radial-gradient(100%_75%_at_50%_30%,#3b322b,#14110f)]">
      <div ref={host} className="absolute inset-0" role="img" aria-label="3D chessboard. Click a piece, then a square, to move." />
      {promotion && (
        <div className="absolute inset-0 grid place-items-center bg-black/40">
          <div className="flex gap-2 rounded-2xl bg-surface p-2 shadow-xl">
            {(["q", "r", "b", "n"] as const).map((p) => (
              <button key={p} onClick={() => promotion.onPick(p)} className="pressable h-16 w-16 rounded-xl hover:bg-surface-2" aria-label={`Promote to ${p}`}>
                {/* eslint-disable-next-line @next/next/no-img-element -- same piece set as the flat board */}
                <img src={`/pieces/cburnett/${promotion.color}${p.toUpperCase()}.svg`} alt="" className="h-full w-full" />
              </button>
            ))}
            <button onClick={promotion.onCancel} className="px-3 text-[13px] text-muted hover:text-text">
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * A grey wood-grain texture drawn on a canvas (no downloaded images). It multiplies
 * the material colour, so the board keeps the chosen theme's square colours.
 */
function grainTexture(seed: number, rings = false) {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d")!;
  g.fillStyle = "#fff";
  g.fillRect(0, 0, 256, 256);
  let n = seed * 9301 + 49297;
  const rand = () => ((n = (n * 9301 + 49297) % 233280) / 233280);
  for (let i = 0; i < 70; i++) {
    const y = rand() * 256;
    const shade = 200 + rand() * 50;
    g.strokeStyle = `rgba(${shade - 40},${shade - 40},${shade - 40},${0.12 + rand() * 0.18})`;
    g.lineWidth = 0.6 + rand() * 2.2;
    g.beginPath();
    for (let x = 0; x <= 256; x += 8) {
      const wave = Math.sin(x / (rings ? 30 : 60) + i) * (rings ? 6 : 2.5);
      if (x === 0) g.moveTo(x, y + wave);
      else g.lineTo(x, y + wave);
    }
    g.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

type Tints = {
  lastMove: string[];
  selected: string | null;
  check: string | null;
  marks: { square: string; color: string }[];
  targets: { square: string; taken: boolean }[];
};

function buildScene(el: HTMLDivElement, onSquare: (sq: string | null) => void) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  // Filmic tone mapping keeps highlights soft instead of blown-out plastic
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  el.appendChild(renderer.domElement);

  let dirty = 10;
  const scene = new THREE.Scene();
  // A soft studio room for reflections on the lacquered pieces and board
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  scene.environment = pmrem.fromScene(room, 0.04).texture;
  scene.environmentIntensity = 0.7;
  room.dispose();
  pmrem.dispose();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
  scene.add(new THREE.HemisphereLight(0xfff3e2, 0x2a2220, 0.55));
  // Warm key light from the side, cool rim light from behind: gives the pieces shape
  const sun = new THREE.DirectionalLight(0xffeedd, 1.25);
  sun.position.set(-5, 11, 7);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.radius = 6;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6 });
  sun.shadow.camera.updateProjectionMatrix();
  scene.add(sun);
  // Fill from the other side so no piece's face goes black
  const fill = new THREE.DirectionalLight(0xfff0e0, 0.45);
  fill.position.set(7, 6, 6);
  scene.add(fill);
  // A strong back light (always behind the board from your seat) outlines every piece, so dark pieces stand out
  const rim = new THREE.DirectionalLight(0xdfe8ff, 1.6);
  rim.position.set(0, 7, -10);
  scene.add(rim);

  // Board: a walnut frame with a rounded edge and 64 wood squares set into it
  const frameMat = new THREE.MeshPhysicalMaterial({ map: grainTexture(7, true), roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.35 });
  const edge = new THREE.Shape();
  const half = 4.45;
  const rad = 0.28;
  edge.moveTo(-half + rad, -half);
  edge.lineTo(half - rad, -half);
  edge.quadraticCurveTo(half, -half, half, -half + rad);
  edge.lineTo(half, half - rad);
  edge.quadraticCurveTo(half, half, half - rad, half);
  edge.lineTo(-half + rad, half);
  edge.quadraticCurveTo(-half, half, -half, half - rad);
  edge.lineTo(-half, -half + rad);
  edge.quadraticCurveTo(-half, -half, -half + rad, -half);
  const frameGeo = new THREE.ExtrudeGeometry(edge, { depth: 0.28, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 4, curveSegments: 12 });
  frameGeo.rotateX(-Math.PI / 2);
  const frame = new THREE.Mesh(frameGeo, frameMat);
  frame.position.y = -0.36; // top edge sits just under the squares
  frame.receiveShadow = true;
  frame.castShadow = true;
  scene.add(frame);
  // A soft contact shadow under the whole board so it sits on something
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: 0.28 }));
  floor.position.y = -0.46;
  floor.receiveShadow = true;
  scene.add(floor);
  // Squares stay matte so the theme's two colours keep their contrast under the studio light
  const lightMat = new THREE.MeshStandardMaterial({ map: grainTexture(3), roughness: 0.55, envMapIntensity: 0.4 });
  const darkMat = new THREE.MeshStandardMaterial({ map: grainTexture(11), roughness: 0.55, envMapIntensity: 0.4 });
  const squareGeo = new THREE.BoxGeometry(1, 0.2, 1); // top at BOARD_TOP
  const overlayGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const dotGeo = new THREE.CircleGeometry(0.16, 32).rotateX(-Math.PI / 2);
  const ringGeo = new THREE.RingGeometry(0.4, 0.48, 40).rotateX(-Math.PI / 2);
  const dotMat = new THREE.MeshBasicMaterial({ color: 0x111111, transparent: true, opacity: 0.32, depthWrite: false });
  const squares: THREE.Mesh[] = [];
  const overlays = new Map<string, THREE.Mesh>();
  const dots = new Map<string, { dot: THREE.Mesh; ring: THREE.Mesh }>();
  for (let f = 0; f < 8; f++)
    for (let r = 1; r <= 8; r++) {
      const sq = `${FILES[f]}${r}`;
      const mesh = new THREE.Mesh(squareGeo, (f + r) % 2 === 1 ? lightMat : darkMat);
      mesh.position.copy(squarePos(sq)).setY(0);
      mesh.receiveShadow = true;
      mesh.userData.square = sq;
      scene.add(mesh);
      squares.push(mesh);
      const tint = new THREE.Mesh(overlayGeo, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }));
      tint.position.copy(squarePos(sq)).setY(BOARD_TOP + 0.002);
      tint.visible = false;
      scene.add(tint);
      overlays.set(sq, tint);
      const dot = new THREE.Mesh(dotGeo, dotMat);
      const ring = new THREE.Mesh(ringGeo, dotMat);
      for (const m of [dot, ring]) {
        m.position.copy(squarePos(sq)).setY(BOARD_TOP + 0.004);
        m.visible = false;
        scene.add(m);
      }
      dots.set(sq, { dot, ring });
    }

  // Tournament wood whatever the 2D theme: honey maple and deep walnut, in a darker walnut frame
  lightMat.color.set(0xb98a55);
  darkMat.color.set(0x5e3620);
  frameMat.color.set(0x2b190f);

  // Pieces: one cached set of shapes per type, two materials
  const geoCache = new Map<PieceType, Part[]>();
  // Ivory and ebony with a lacquer coat: the coat's reflections keep black pieces readable on dark squares
  const whiteMat = new THREE.MeshPhysicalMaterial({ color: 0xe9d7b4, roughness: 0.42, clearcoat: 0.9, clearcoatRoughness: 0.15, sheen: 0.4, sheenColor: new THREE.Color(0xfff8ee) });
  const blackMat = new THREE.MeshPhysicalMaterial({ color: 0x1c1714, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 1.4 });
  const groups = new Map<string, THREE.Group>();
  const makePiece = (p: TrackedPiece) => {
    if (!geoCache.has(p.type)) geoCache.set(p.type, pieceParts(p.type));
    const g = new THREE.Group();
    for (const part of geoCache.get(p.type)!) {
      const m = new THREE.Mesh(part.geo, p.color === "w" ? whiteMat : blackMat);
      if (part.at) m.position.set(...part.at);
      if (part.scale) m.scale.set(...part.scale);
      m.castShadow = true;
      m.receiveShadow = true;
      g.add(m);
    }
        g.scale.setScalar(1.08);
    // Knights turned side-on, facing the middle, so the horse's profile shows from either seat
    if (p.type === "n") g.rotation.y = FILES.indexOf(p.square[0]) < 4 ? 0 : Math.PI;
    g.position.copy(squarePos(p.square));
    scene.add(g);
    return g;
  };

  // A fixed seat at the table: low enough that pieces stand up, high enough to see the far rank
  let theta = 0;
  const placeCamera = () => {
    rim.position.set(-10 * Math.sin(theta), 7, -10 * Math.cos(theta));
    const phi = 0.86; // angle from straight down
    const radius = 17.2;
    camera.position.set(radius * Math.sin(phi) * Math.sin(theta), radius * Math.cos(phi), radius * Math.sin(phi) * Math.cos(theta));
    // Aim a little in front of the centre so the board sits in the middle of its frame
    camera.lookAt(0.55 * Math.sin(theta), 0, 0.55 * Math.cos(theta));
    dirty = 2;
  };

  const resize = () => {
    const w = el.clientWidth || 1;
    renderer.setSize(w, w, false);
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    dirty = 2;
  };
  const ro = new ResizeObserver(resize);
  ro.observe(el);

  // Clicks pick a piece or a square
  const ray = new THREE.Raycaster();
  const onClick = (e: MouseEvent) => {
    const r = el.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera);
    const pieceHit = ray.intersectObjects([...groups.values()], true)[0];
    if (pieceHit) {
      let o: THREE.Object3D | null = pieceHit.object;
      while (o && !o.userData.square) o = o.parent;
      if (o) return onSquare(o.userData.square);
    }
    const sqHit = ray.intersectObjects(squares)[0];
    onSquare(sqHit ? sqHit.object.userData.square : null);
  };
  el.addEventListener("click", onClick);


  // Render only while something changes: pieces sliding, the camera turning, new tints
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let frameId = 0;
  const tick = () => {
    frameId = requestAnimationFrame(tick);
    let moving = false;
    for (const g of groups.values()) {
      const target = g.userData.target as THREE.Vector3;
      const d = Math.hypot(target.x - g.position.x, target.z - g.position.z);
      if (d > 0.002 && !reduce) {
        moving = true;
        g.position.x += (target.x - g.position.x) * 0.22;
        g.position.z += (target.z - g.position.z) * 0.22;
        // A small hop while travelling
        g.position.y = BOARD_TOP + Math.min(0.35, d * 0.25);
      } else g.position.copy(target);
    }
    if (moving || dirty > 0) {
      renderer.render(scene, camera);
      dirty = Math.max(0, dirty - 1);
    }
  };

  placeCamera();
  resize();
  tick();

  return {
    setView(flipped: boolean) {
      theta = flipped ? Math.PI : 0;
      placeCamera();
    },
    setPieces(list: TrackedPiece[]) {
      const ids = new Set(list.map((p) => p.id));
      for (const [id, g] of groups)
        if (!ids.has(id)) {
          scene.remove(g);
          groups.delete(id);
        }
      for (const p of list) {
        // A promoted pawn keeps its id but changes shape: rebuild it
        let g = groups.get(p.id);
        if (g && g.userData.type !== p.type) {
          scene.remove(g);
          g = undefined;
        }
        if (!g) {
          g = makePiece(p);
          g.userData.type = p.type;
          groups.set(p.id, g);
        }
        g.userData.square = p.square;
        g.userData.target = squarePos(p.square);
      }
      dirty = 4;
    },
    setTints({ lastMove, selected, check, marks, targets }: Tints) {
      for (const m of overlays.values()) m.visible = false;
      for (const { dot, ring } of dots.values()) dot.visible = ring.visible = false;
      const tint = (sq: string, css: string) => {
        const m = overlays.get(sq);
        if (!m) return;
        const { color, alpha } = cssColor(css);
        const mat = m.material as THREE.MeshBasicMaterial;
        mat.color.copy(color);
        // Tints stay see-through so the square's colour shows under them
        mat.opacity = Math.min(alpha, 0.7);
        m.visible = true;
      };
      lastMove.forEach((sq) => tint(sq, "rgb(150 170 200 / 0.55)"));
      marks.forEach((m) => tint(m.square, m.color));
      if (check) tint(check, "rgb(229 72 77 / 0.65)");
      if (selected) tint(selected, "rgb(236 196 86 / 0.7)");
      for (const t of targets) {
        const d = dots.get(t.square);
        if (d) (t.taken ? d.ring : d.dot).visible = true;
      }
      dirty = 2;
    },
    dispose() {
      cancelAnimationFrame(frameId);
      scene.environment?.dispose();
      for (const m of [frameMat, lightMat, darkMat]) m.map?.dispose();
      ro.disconnect();
      el.removeEventListener("click", onClick);
      const geos = new Set<THREE.BufferGeometry>();
      const mats = new Set<THREE.Material>();
      scene.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          geos.add(o.geometry);
          (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => mats.add(m));
        }
      });
      // Cached piece shapes not on the board right now (captured pieces) too
      for (const parts of geoCache.values()) parts.forEach((p) => geos.add(p.geo));
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
