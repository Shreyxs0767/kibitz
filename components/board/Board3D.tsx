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
  return new THREE.LatheGeometry(smooth, 40);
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

type Handlers = {
  /** A click on a square (or empty space: null). */
  click: (sq: string | null) => void;
  /** A press on a piece: true if it may be dragged (it's yours to move). */
  grab: (sq: string) => boolean;
  /** A dragged piece let go over a square: true if that was a legal move. */
  drop: (from: string, to: string | null) => boolean;
};

/**
 * A real 3D chessboard (three.js): natural wood pieces on a high-contrast board in a wooden frame,
 * seen from a seat at the table. Drag a piece to a square, or click the piece and then the square.
 * Shows the same position and moves as the flat Board; arrows and move badges stay on the flat view.
 */
export function Board3D({ pieces, flipped = false, lastMove, check, input, marks, promotion, fallback }: BoardProps & { fallback: ReactNode }) {
  const host = useRef<HTMLDivElement>(null);
  const api = useRef<ReturnType<typeof buildScene> | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  // The latest props for the handlers, which live inside the scene
  const live = useRef({ input, selected });
  useEffect(() => {
    live.current = { input, selected };
  });

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    try {
      api.current = buildScene(el, {
        click(sq) {
          const { input: inp, selected: sel } = live.current;
          if (!inp || !sq) return setSelected(null);
          if (sel && inp.targets(sel).includes(sq)) {
            inp.onMove(sel, sq);
            setSelected(null);
          } else setSelected(inp.canMove(sq) ? sq : null);
        },
        grab(sq) {
          const inp = live.current.input;
          if (!inp?.canMove(sq)) return false;
          setSelected(sq);
          return true;
        },
        drop(from, to) {
          const inp = live.current.input;
          if (!inp || !to || !inp.targets(from).includes(to)) return false;
          inp.onMove(from, to);
          setSelected(null);
          return true;
        },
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
    <div className="relative aspect-square w-full select-none overflow-hidden rounded-[6px] bg-[#5a3e2c]">
      <div ref={host} className="absolute inset-0 touch-none" role="img" aria-label="3D chessboard. Drag a piece to a square, or click the piece and then the square." />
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

/* --------------------------------------------------------------- textures */
// All drawn on canvases: no downloaded images

const seeded = (seed: number) => {
  let n = seed * 9301 + 49297;
  return () => (n = (n * 9301 + 49297) % 233280) / 233280;
};

const toTexture = (c: HTMLCanvasElement, repeat = 1) => {
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.anisotropy = 4;
  return tex;
};

/** Wood grain in grey, to multiply a material's colour: long wavy lines, darker where `rings`. */
function woodCanvas(seed: number, size = 256, lines = 70, strength = 1) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d")!;
  g.fillStyle = "#fff";
  g.fillRect(0, 0, size, size);
  const rand = seeded(seed);
  for (let i = 0; i < lines; i++) {
    const y = rand() * size;
    const shade = 150 + rand() * 70;
    g.strokeStyle = `rgba(${shade},${shade - 8},${shade - 18},${(0.1 + rand() * 0.2) * strength})`;
    g.lineWidth = 0.6 + rand() * 2.4;
    g.beginPath();
    for (let x = 0; x <= size; x += 8) {
      const yy = y + Math.sin(x / 50 + i) * 3 + Math.sin(x / 13 + i * 2) * 0.8;
      if (x === 0) g.moveTo(x, yy);
      else g.lineTo(x, yy);
    }
    g.stroke();
  }
  return c;
}

/** Soft marble veins in grey, for the squares. */
function marbleTexture(seed: number) {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d")!;
  g.fillStyle = "#fff";
  g.fillRect(0, 0, 256, 256);
  const rand = seeded(seed);
  g.filter = "blur(1px)";
  for (let i = 0; i < 14; i++) {
    g.strokeStyle = `rgba(150,150,150,${0.08 + rand() * 0.16})`;
    g.lineWidth = 0.5 + rand() * 2;
    g.beginPath();
    let x = rand() * 256;
    let y = rand() * 256;
    g.moveTo(x, y);
    for (let k = 0; k < 6; k++) {
      x += (rand() - 0.3) * 90;
      y += (rand() - 0.5) * 70;
      g.quadraticCurveTo(x - 20 + rand() * 40, y - 20 + rand() * 40, x, y);
    }
    g.stroke();
  }
  return toTexture(c);
}

/** The frame's top: maple with a dark inlay line around the squares and a–h, 1–8 facing whoever sits at the table. */
function frameTopTexture(flipped: boolean) {
  const size = 1024;
  const c = woodCanvas(5, size, 160, 1.2);
  const g = c.getContext("2d")!;
  const sq = size / FRAME_SPAN;
  const border = (FRAME_SPAN - 8) / 2;
  const inner = border * sq;
  g.strokeStyle = "rgba(60,35,20,0.85)";
  g.lineWidth = 6;
  g.strokeRect(inner - 8, inner - 8, 8 * sq + 16, 8 * sq + 16);
  g.fillStyle = "rgba(70,42,25,0.8)";
  g.font = `600 ${Math.round(sq * 0.3)}px system-ui, sans-serif`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  const label = (text: string, x: number, y: number) => {
    g.save();
    g.translate(x, y);
    if (flipped) g.rotate(Math.PI);
    g.fillText(text, 0, 0);
    g.restore();
  };
  const near = flipped ? inner / 2 : size - inner / 2; // the border nearest the player
  const side = flipped ? size - inner / 2 : inner / 2;
  for (let i = 0; i < 8; i++) {
    label(FILES[i].toUpperCase(), inner + (i + 0.5) * sq, near);
    label(String(8 - i), side, inner + (i + 0.5) * sq);
  }
  return toTexture(c);
}

/* ------------------------------------------------------------------ scene */

type Tints = {
  lastMove: string[];
  selected: string | null;
  check: string | null;
  marks: { square: string; color: string }[];
  targets: { square: string; taken: boolean }[];
};

/** Width of the board with its frame, in squares. */
const FRAME_SPAN = 9.6;

function buildScene(el: HTMLDivElement, on: Handlers) {
  const touch = window.matchMedia("(pointer: coarse)").matches;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
  // Phones get fewer pixels and a smaller shadow map: smooth beats sharp when dragging
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, touch ? 1.5 : 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.95;
  el.appendChild(renderer.domElement);

  let dirty = 10;
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  scene.environment = pmrem.fromScene(room, 0.04).texture;
  scene.environmentIntensity = 0.5;
  room.dispose();
  pmrem.dispose();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);

  // A bright, warm room: sky light, a key light high on the left, a soft fill, and a back light for outlines
  scene.add(new THREE.HemisphereLight(0xfff4e4, 0x5a4030, 0.6));
  const sun = new THREE.DirectionalLight(0xfff0dc, 1.6);
  sun.position.set(-6, 13, 6);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(touch ? 1024 : 2048);
  sun.shadow.radius = 5;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7 });
  sun.shadow.camera.updateProjectionMatrix();
  scene.add(sun);
  const fill = new THREE.DirectionalLight(0xffeedd, 0.45);
  fill.position.set(8, 6, 7);
  scene.add(fill);
  const rim = new THREE.DirectionalLight(0xffffff, 0.9);
  scene.add(rim);

  // The table the board stands on
  const tableMat = new THREE.MeshStandardMaterial({ map: toTexture(woodCanvas(21, 512, 120, 1.4), 3), color: 0x7a5640, roughness: 0.6 });
  const table = new THREE.Mesh(new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), tableMat);
  table.position.y = -0.5;
  table.receiveShadow = true;
  scene.add(table);

  // The frame: a light maple slab with rounded corners; its top carries the inlay and coordinates
  const half = FRAME_SPAN / 2;
  const rad = 0.25;
  const edge = new THREE.Shape();
  edge.moveTo(-half + rad, -half);
  edge.lineTo(half - rad, -half);
  edge.quadraticCurveTo(half, -half, half, -half + rad);
  edge.lineTo(half, half - rad);
  edge.quadraticCurveTo(half, half, half - rad, half);
  edge.lineTo(-half + rad, half);
  edge.quadraticCurveTo(-half, half, -half, half - rad);
  edge.lineTo(-half, -half + rad);
  edge.quadraticCurveTo(-half, -half, -half + rad, -half);
  const frameSideMat = new THREE.MeshStandardMaterial({ map: toTexture(woodCanvas(9), 2), color: 0xb48a60, roughness: 0.5 });
  const frameGeo = new THREE.ExtrudeGeometry(edge, { depth: 0.5, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 3, curveSegments: 8 });
  frameGeo.rotateX(-Math.PI / 2);
  const frame = new THREE.Mesh(frameGeo, frameSideMat);
  frame.position.y = -0.5;
  frame.castShadow = true;
  frame.receiveShadow = true;
  scene.add(frame);
  const frameTopMat = new THREE.MeshStandardMaterial({ map: frameTopTexture(false), color: 0xd2a676, roughness: 0.45 });
  const frameTop = new THREE.Mesh(new THREE.PlaneGeometry(FRAME_SPAN, FRAME_SPAN).rotateX(-Math.PI / 2), frameTopMat);
  frameTop.position.y = 0.065;
  frameTop.receiveShadow = true;
  scene.add(frameTop);

  // Squares: cream and charcoal marble, as far apart in brightness as wood pieces allow
  const lightMat = new THREE.MeshStandardMaterial({ map: marbleTexture(3), color: 0xe4dccd, roughness: 0.35 });
  const darkMat = new THREE.MeshStandardMaterial({ map: marbleTexture(11), color: 0x262322, roughness: 0.4 });
  const squareGeo = new THREE.BoxGeometry(1, 0.1, 1);
  const overlayGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const dotGeo = new THREE.CircleGeometry(0.16, 32).rotateX(-Math.PI / 2);
  const ringGeo = new THREE.RingGeometry(0.4, 0.48, 40).rotateX(-Math.PI / 2);
  const dotMat = new THREE.MeshBasicMaterial({ color: 0x2a8a4a, transparent: true, opacity: 0.6, depthWrite: false });
  const squares: THREE.Mesh[] = [];
  const overlays = new Map<string, THREE.Mesh>();
  const dots = new Map<string, { dot: THREE.Mesh; ring: THREE.Mesh }>();
  for (let f = 0; f < 8; f++)
    for (let r = 1; r <= 8; r++) {
      const sq = `${FILES[f]}${r}`;
      const mesh = new THREE.Mesh(squareGeo, (f + r) % 2 === 1 ? lightMat : darkMat);
      mesh.position.copy(squarePos(sq)).setY(BOARD_TOP - 0.05);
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

  // Pieces: light boxwood and dark rosewood, satin-varnished, grain running up the piece
  const pieceGrain = toTexture(woodCanvas(13, 256, 50, 0.8));
  pieceGrain.rotation = Math.PI / 2;
  pieceGrain.repeat.set(1, 3);
  const whiteMat = new THREE.MeshPhysicalMaterial({ map: pieceGrain, color: 0xe2b47c, roughness: 0.42, clearcoat: 0.45, clearcoatRoughness: 0.3 });
  const blackMat = new THREE.MeshPhysicalMaterial({ map: pieceGrain, color: 0x5a321d, roughness: 0.38, clearcoat: 0.55, clearcoatRoughness: 0.25 });
  const geoCache = new Map<PieceType, Part[]>();
  const groups = new Map<string, THREE.Group>();
  const makePiece = (p: TrackedPiece) => {
    if (!geoCache.has(p.type)) geoCache.set(p.type, pieceParts(p.type));
    const g = new THREE.Group();
    for (const part of geoCache.get(p.type)!) {
      const m = new THREE.Mesh(part.geo, p.color === "w" ? whiteMat : blackMat);
      if (part.at) m.position.set(...part.at);
      if (part.scale) m.scale.set(...part.scale);
      m.castShadow = true;
      m.receiveShadow = !touch; // self-shadowing is costly and barely visible on a phone
      g.add(m);
    }
    g.scale.setScalar(1.14);
    // Knights side-on, facing the middle, so the horse's profile shows from either seat
    if (p.type === "n") g.rotation.y = FILES.indexOf(p.square[0]) < 4 ? 0 : Math.PI;
    g.position.copy(squarePos(p.square));
    scene.add(g);
    return g;
  };

  // A seat at the table, low enough that the pieces stand tall
  let theta = 0;
  const placeCamera = () => {
    const phi = 0.8; // angle from straight down
    const radius = 18.2;
    camera.position.set(radius * Math.sin(phi) * Math.sin(theta), radius * Math.cos(phi), radius * Math.sin(phi) * Math.cos(theta));
    camera.lookAt(0.6 * Math.sin(theta), 0, 0.6 * Math.cos(theta));
    rim.position.set(-9 * Math.sin(theta), 8, -9 * Math.cos(theta));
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

  // Pointer input: press a piece and drag it to a square, or click a piece and then a square
  const ray = new THREE.Raycaster();
  const boardPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -BOARD_TOP);
  const hitPoint = new THREE.Vector3();
  const aim = (e: PointerEvent) => {
    const r = el.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera);
  };
  const squareAt = (p: THREE.Vector3) => {
    const f = Math.floor(p.x + 4);
    const rank = Math.floor(4.5 - p.z + 0.5);
    return f >= 0 && f < 8 && rank >= 1 && rank <= 8 ? `${FILES[f]}${rank}` : null;
  };
  // Of the pieces under the pointer, the one standing on the square under it wins: a tall piece in
  // front shouldn't steal the press meant for a short one behind it
  const pieceUnder = () => {
    const owner = (o: THREE.Object3D | null) => {
      while (o && !o.userData.square) o = o.parent;
      return o as THREE.Group | null;
    };
    const hits = ray.intersectObjects([...groups.values()], true).map((h) => owner(h.object)).filter(Boolean) as THREE.Group[];
    const sq = ray.ray.intersectPlane(boardPlane, hitPoint) ? squareAt(hitPoint) : null;
    return hits.find((g) => g.userData.square === sq) ?? hits[0] ?? null;
  };
  let press: { x: number; y: number; group: THREE.Group | null; from: string | null; dragging: boolean } | null = null;
  const onDown = (e: PointerEvent) => {
    aim(e);
    const group = pieceUnder();
    const from = group ? (group.userData.square as string) : ray.ray.intersectPlane(boardPlane, hitPoint) && squareAt(hitPoint);
    const draggable = !!group && on.grab(group.userData.square);
    press = { x: e.clientX, y: e.clientY, group: draggable ? group : null, from: from || null, dragging: false };
    try {
      el.setPointerCapture(e.pointerId); // keeps the drag going if the finger leaves the board
    } catch {}
  };
  const onMove = (e: PointerEvent) => {
    if (!press?.group) return;
    if (!press.dragging && Math.hypot(e.clientX - press.x, e.clientY - press.y) < 5) return;
    press.dragging = true;
    aim(e);
    if (!ray.ray.intersectPlane(boardPlane, hitPoint)) return;
    // The piece follows the finger, lifted a little so it reads as picked up
    press.group.userData.held = true;
    press.group.position.set(Math.max(-4.3, Math.min(4.3, hitPoint.x)), BOARD_TOP + 0.35, Math.max(-4.3, Math.min(4.3, hitPoint.z)));
    dirty = 2;
  };
  const onUp = (e: PointerEvent) => {
    const p = press;
    press = null;
    if (!p) return;
    if (p.dragging && p.group) {
      aim(e);
      const to = ray.ray.intersectPlane(boardPlane, hitPoint) ? squareAt(hitPoint) : null;
      p.group.userData.held = false;
      // A legal drop moves it there (the new position arrives through setPieces); anything else glides back
      if (on.drop(p.group.userData.square, to)) p.group.position.copy(squarePos(to!));
      dirty = 4;
      return;
    }
    on.click(p.from);
  };
  const onCancel = () => {
    if (press?.group) press.group.userData.held = false;
    press = null;
    dirty = 4;
  };
  el.addEventListener("pointerdown", onDown);
  el.addEventListener("pointermove", onMove);
  el.addEventListener("pointerup", onUp);
  el.addEventListener("pointercancel", onCancel);

  // Render only while something changes: a piece sliding or held, new tints, a resize
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let frameId = 0;
  const tick = () => {
    frameId = requestAnimationFrame(tick);
    let moving = false;
    for (const g of groups.values()) {
      if (g.userData.held) continue;
      const target = g.userData.target as THREE.Vector3;
      const d = Math.hypot(target.x - g.position.x, target.z - g.position.z) + Math.abs(target.y - g.position.y);
      if (d > 0.003 && !reduce) {
        moving = true;
        g.position.lerp(target, 0.25);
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
      frameTopMat.map?.dispose();
      frameTopMat.map = frameTopTexture(flipped);
      frameTopMat.needsUpdate = true;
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
        // Tints stay see-through so the square shows under them
        mat.opacity = Math.min(alpha, 0.7);
        m.visible = true;
      };
      lastMove.forEach((sq) => tint(sq, "rgb(230 150 40 / 0.5)"));
      marks.forEach((m) => tint(m.square, m.color));
      if (check) tint(check, "rgb(229 72 77 / 0.65)");
      if (selected) tint(selected, "rgb(240 170 50 / 0.65)");
      for (const t of targets) {
        const d = dots.get(t.square);
        if (d) (t.taken ? d.ring : d.dot).visible = true;
      }
      dirty = 2;
    },
    dispose() {
      cancelAnimationFrame(frameId);
      scene.environment?.dispose();
      for (const m of [tableMat, frameSideMat, frameTopMat, lightMat, darkMat]) m.map?.dispose();
      pieceGrain.dispose();
      ro.disconnect();
      el.removeEventListener("pointerdown", onDown);
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerup", onUp);
      el.removeEventListener("pointercancel", onCancel);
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
