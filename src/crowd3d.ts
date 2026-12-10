// The studio audience: little inhabitants of every world on floating stands round the arena,
// watching the show. Every spectator is built from spheres and cones, drawn as two instanced meshes
// (two draw calls for the whole crowd, so a phone keeps up). src/game/crowd.ts decides when they
// react; cheer() starts a reaction and syncCrowd() moves them each frame.
import * as THREE from 'three';
import type { Reaction } from './game/crowd';

/** One part of a spectator, in its own frame: +z faces the arena, y is up from its feet. */
interface Part { cone: boolean; color: number; x: number; y: number; z: number; sx: number; sy: number; sz: number; flip?: boolean }
interface Fan { x: number; y: number; z: number; yaw: number; ph: number; delay: number; stand: number; parts: Part[]; first: number[] }

const WOOD = 0xc98b4e, WOOD_DARK = 0x9a6236, EYE = 0xffffff, PUPIL = 0x2b1a12;
const FLAVOURS = [0xff8fb0, 0x9ef0c8, 0x8a5a3c, 0xfff1c8, 0xffd23f];

/** A small seeded random, so the crowd sits the same way in every check. */
function rng(seed: number): () => number { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

const sph = (color: number, x: number, y: number, z: number, sx: number, sy = sx, sz = sx): Part => ({ cone: false, color, x, y, z, sx, sy, sz });
const cone = (color: number, x: number, y: number, z: number, r: number, h: number, flip = false): Part => ({ cone: true, color, x, y, z, sx: r, sy: h, sz: r, flip });
/** Two eyes looking at the arena, at height y, spaced w apart, on a face d in front of the middle. */
const eyes = (y: number, w: number, d: number, s = 0.065): Part[] => [-1, 1].flatMap(k => [sph(EYE, k * w, y, d, s), sph(PUPIL, k * w, y, d + s * 0.6, s * 0.5)]);

/** The inhabitants who come to watch: a gelato, a crab, a penguin, an octopus, a duckling, a coconut. */
const KINDS: ((r: () => number) => Part[])[] = [
  r => [cone(0xe9b46a, 0, 0.22, 0, 0.2, 0.44, true), sph(FLAVOURS[Math.floor(r() * FLAVOURS.length)], 0, 0.5, 0, 0.25, 0.22, 0.25), ...eyes(0.52, 0.09, 0.21)],
  () => [sph(0xf0553c, 0, 0.2, 0, 0.32, 0.2, 0.26), sph(0xf0553c, -0.34, 0.36, 0.05, 0.12), sph(0xf0553c, 0.34, 0.36, 0.05, 0.12), ...eyes(0.4, 0.1, 0.05, 0.075)],
  () => [sph(0x2b2f45, 0, 0.32, 0, 0.24, 0.33, 0.22), sph(0xffffff, 0, 0.28, 0.1, 0.17, 0.24, 0.14), cone(0xff9a2e, 0, 0.44, 0.24, 0.05, 0.12), ...eyes(0.5, 0.08, 0.17, 0.055)],
  () => [sph(0xa86be0, 0, 0.36, 0, 0.27, 0.3, 0.27), sph(0xa86be0, -0.18, 0.08, 0.12, 0.08), sph(0xa86be0, 0.18, 0.08, 0.12, 0.08), sph(0xa86be0, 0, 0.08, 0.2, 0.08), ...eyes(0.4, 0.1, 0.24)],
  () => [sph(0xffd84a, 0, 0.24, 0, 0.26, 0.24, 0.26), sph(0xffd84a, 0, 0.52, 0.04, 0.17), cone(0xff8a2e, 0, 0.5, 0.2, 0.06, 0.12), ...eyes(0.58, 0.07, 0.15, 0.05)],
  () => [sph(0x7a4a2c, 0, 0.3, 0, 0.28), sph(0xfff6e6, 0, 0.3, 0.2, 0.15, 0.13, 0.08), ...eyes(0.42, 0.1, 0.24)],
];

/** Where the stands float: angle round the arena (radians, 0 = right, -π/2 = the back) and distance. */
const STANDS: { a: number; d: number }[] = [
  { a: -2.55, d: 13 }, { a: -2.0, d: 12.6 }, { a: -1.14, d: 12.6 }, { a: -0.59, d: 13 }, // the back, under the scores
  { a: Math.PI, d: 12.3 }, { a: 0, d: 12.3 },                                                 // the sides (the front is too near the camera)
];
const SEATS_FRONT = 5, SEATS_BACK = 4, STAND_W = 4.2, FAN_SIZE = 1.25;

const fans: Fan[] = [];
let spheres: THREE.InstancedMesh, cones: THREE.InstancedMesh;
const stands: THREE.Group[] = [];
let mood: { r: Reaction; at: number } | null = null;
let sea = 0;

/** Builds the stands and the crowd in `scene`, with the sea's surface at `seaY`. */
export function buildCrowd(scene: THREE.Scene, seaY: number): void {
  const r = rng(11); sea = seaY;
  const wood = new THREE.MeshStandardMaterial({ color: WOOD, roughness: 0.85 }), dark = new THREE.MeshStandardMaterial({ color: WOOD_DARK, roughness: 0.9 });
  const float = new THREE.MeshStandardMaterial({ color: 0xff5a5a, roughness: 0.6 }), floatW = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 });
  const tierH = 0.5;
  for (const s of STANDS) {
    const g = new THREE.Group(), x = Math.cos(s.a) * s.d, z = Math.sin(s.a) * s.d;
    g.position.set(x, seaY, z); g.rotation.y = Math.atan2(-x, -z); // its front (+z) faces the middle
    const deck = new THREE.Mesh(new THREE.BoxGeometry(STAND_W, 0.35, 2.4), wood); deck.position.y = 0.12; g.add(deck);
    const tier = new THREE.Mesh(new THREE.BoxGeometry(STAND_W, tierH, 1.1), dark); tier.position.set(0, 0.3 + tierH / 2, -0.62); g.add(tier);
    for (const k of [-1, 1]) for (const f of [-1, 1]) { // red-and-white floats at the corners
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.12, 8, 16), (k + f) % 4 ? float : floatW);
      ring.rotation.y = Math.PI / 2; ring.position.set(k * (STAND_W / 2 + 0.05), 0.05, f * 0.85); g.add(ring);
    }
    scene.add(g); stands.push(g);
    const seat = (lx: number, ly: number, lz: number): void => { // a spectator, in the world
      const c = Math.cos(g.rotation.y), sn = Math.sin(g.rotation.y);
      const kind = KINDS[Math.floor(r() * KINDS.length)];
      fans.push({ x: x + lx * c + lz * sn, y: seaY + ly, z: z - lx * sn + lz * c, yaw: g.rotation.y + (r() - 0.5) * 0.3, ph: r() * 6.28, delay: r() * 0.25, stand: stands.length - 1, parts: kind(r), first: [] });
    };
    for (let k = 0; k < SEATS_FRONT; k++) seat((k - (SEATS_FRONT - 1) / 2) * (STAND_W / SEATS_FRONT) + (r() - 0.5) * 0.15, 0.3, 0.45);
    for (let k = 0; k < SEATS_BACK; k++) seat((k - (SEATS_BACK - 1) / 2) * (STAND_W / SEATS_BACK) + (r() - 0.5) * 0.15, 0.3 + tierH, -0.62);
  }
  const nS = fans.reduce((n, f) => n + f.parts.filter(p => !p.cone).length, 0), nC = fans.reduce((n, f) => n + f.parts.filter(p => p.cone).length, 0);
  const lit = new THREE.MeshStandardMaterial({ roughness: 0.55 });
  spheres = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 10), lit, nS);
  cones = new THREE.InstancedMesh(new THREE.ConeGeometry(1, 1, 12), lit, nC);
  const col = new THREE.Color();
  let iS = 0, iC = 0;
  for (const f of fans) for (const p of f.parts) {
    const into = p.cone ? cones : spheres, i = p.cone ? iC++ : iS++;
    into.setColorAt(i, col.setHex(p.color)); f.first.push(i);
  }
  for (const m of [spheres, cones]) { m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(m); }
  syncCrowd(0);
}

/** The crowd reacts: every spectator in a moment, each a little after the others. */
export function cheer(r: Reaction, now: number): void { mood = { r, at: now }; }

const LENGTH: Record<Reaction, number> = { tensione: 3, risata: 1.6, ooh: 1.5, applausi: 2, boato: 3 };
const M = new THREE.Matrix4(), P = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S = new THREE.Vector3(), FLIP = new THREE.Matrix4().makeRotationX(Math.PI);

/** Moves the crowd to time `t` (seconds): an idle sway, or the reaction under way. */
export function syncCrowd(t: number): void {
  if (!spheres) return;
  const bob = (k: number): number => Math.sin(t * 1.3 + k) * 0.03;
  stands.forEach((g, k) => { g.position.y = sea + bob(k); }); // the stands bob on the water
  for (const f of fans) {
    let up = Math.abs(Math.sin(t * 2 + f.ph)) * 0.03, roll = Math.sin(t * 1.1 + f.ph) * 0.05, lean = 0, sq = 1, jx = 0;
    if (mood) {
      const s = t - mood.at - f.delay, len = LENGTH[mood.r];
      if (s >= 0 && s < len) {
        const k = Math.min(1, s / 0.12) * Math.min(1, (len - s) / 0.5); // swell in, fade out
        switch (mood.r) {
          case 'risata': roll = Math.sin(s * 22 + f.ph) * 0.3 * k; up += Math.abs(Math.sin(s * 11 + f.ph)) * 0.12 * k; lean = -0.15 * k; break;
          case 'ooh': lean = -0.35 * k; sq = 1 + 0.15 * k; break;
          case 'applausi': up += Math.abs(Math.sin(s * 9 + f.ph)) * 0.35 * k; break;
          case 'boato': up += Math.abs(Math.sin(s * 10 + f.ph)) * 0.6 * k; roll = Math.sin(s * 5 + f.ph) * 0.2 * k; break;
          case 'tensione': lean = 0.25 * k; jx = Math.sin(s * 40 + f.ph) * 0.02 * k; sq = 1 - 0.08 * k; break;
        }
      }
    }
    E.set(lean, f.yaw, roll, 'YXZ'); Q.setFromEuler(E);
    M.compose(V.set(f.x + jx, f.y + up + bob(f.stand), f.z), Q, S.set(FAN_SIZE / Math.sqrt(sq), FAN_SIZE * sq, FAN_SIZE / Math.sqrt(sq)));
    f.parts.forEach((p, j) => {
      P.compose(V.set(p.x, p.y, p.z), Q.identity(), S.set(p.sx, p.sy, p.sz));
      if (p.flip) P.multiply(FLIP);
      P.premultiply(M);
      (p.cone ? cones : spheres).setMatrixAt(f.first[j], P);
    });
  }
  if (mood && (t - mood.at > LENGTH[mood.r] + 0.5 || t < mood.at - 1)) mood = null; // over, or a new match restarted the clock
  spheres.instanceMatrix.needsUpdate = true; cones.instanceMatrix.needsUpdate = true;
}
