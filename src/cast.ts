// The cast in 3D: the gelato is a model made with Hunyuan 3D; the others are built from simple
// shapes, each with its own silhouette. Every character faces +z. The seat's colour is on the ring
// at their feet, and on the gelato, whose flavour is the seat's colour.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import gelatoData from './models/gelato-hd';
import coccodrilloData from './models/coccodrillo-hd';
import { PCOL, PDARK } from './game/palette';
import type { CharKind } from './game/types';

export interface CharView {
  kind: CharKind;
  root: THREE.Group;
  /** The main skin: it glows hot in the sun. */
  skin: THREE.MeshStandardMaterial;
  /** Height of the top of the head at full health. */
  height: number;
  /** Moves arms, legs, claws and tentacles for a pose (built characters; a model has none yet). */
  rig?: (p: Pose) => void;
}

/** What a character is doing, for its limbs. */
export type Act = 'walk' | 'shove' | 'win' | 'stun' | 'carry' | 'dig' | 'down' | 'jump';
/** The pose its limbs follow: phase is the step cycle (one hop per half turn), run 0..1. */
export interface Pose { t: number; dt: number; phase: number; run: number; act: Act }

/** A joint: a group at the shoulder or hip that its limb hangs from. */
function joint(parent: THREE.Object3D, x: number, y: number, z: number): THREE.Group {
  const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g;
}
/** Eases a joint's rotation toward the target, so a change of pose never snaps. */
function ease(o: THREE.Object3D, rx: number, rz: number, k: number, ry?: number): void {
  o.rotation.x += (rx - o.rotation.x) * k; o.rotation.z += (rz - o.rotation.z) * k;
  if (ry !== undefined) o.rotation.y += (ry - o.rotation.y) * k;
}
const easeK = (p: Pose): number => 1 - Math.exp(-p.dt * 16);
/** An arm's rotation [x, z] for the pose. sx is the side (+1 its left, -1 its right). A hanging
 *  limb (flipper, wing) points down from the joint; a raised one (the crab's claws) points up:
 *  they swing outward and forward with opposite signs. amp scales the big gestures. */
function armPose(p: Pose, sx: number, hang: boolean, amp = 1): [number, number] {
  const o = hang ? sx : -sx, f = hang ? -1 : 1, t = p.t, side = sx > 0 ? 0 : Math.PI;
  switch (p.act) {
    case 'shove': return [f * 1.15, -o * 0.15];
    case 'win': return [0, o * amp * (0.9 + 0.4 * Math.sin(t * 14 + sx))];
    case 'stun': return [0.4 * Math.sin(t * 19 + sx), o * amp * 0.6 * Math.sin(t * 24 + sx * 1.3)];
    case 'carry': return [f * 0.15, hang ? o * 2.5 : -o * 0.45];
    case 'dig': return [f * (0.9 + 0.5 * Math.sin(t * 18 + side)), 0];
    case 'down': return [0, o * 1.2];
    case 'jump': return [f * -0.2, o * amp * 1.3];
    default: { // walking: arms swing against the legs; standing they sway a little
      const sw = Math.sin(p.phase + side + Math.PI);
      return [f * 0.45 * p.run * sw, o * (0.08 + 0.06 * Math.sin(t * 2.6 + side) * (1 - p.run) + 0.2 * p.run * Math.max(0, sw))];
    }
  }
}
/** A leg's swing about its hip: alternating steps while it runs, still otherwise. */
function legSwing(p: Pose, offset: number): number {
  if (p.act === 'stun') return 0.35 * Math.sin(p.t * 22 + offset);
  if (p.act === 'win') return 0.3 * Math.sin(p.t * 16 + offset);
  if (p.act === 'jump') return 0.35 * Math.sin(offset);
  return 0.55 * p.run * Math.sin(p.phase + offset);
}

// a soft vinyl-toy look: a little shine, no metal
const lam = (c: number, rough = 0.55): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color: c, roughness: rough, metalness: 0 });
const WHITE = new THREE.MeshBasicMaterial({ color: 0xffffff });
const BLACK = new THREE.MeshBasicMaterial({ color: 0x2b1a12 });
function add(root: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, s?: [number, number, number]): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); if (s) m.scale.set(...s); root.add(m); return m;
}
const sphere = (r: number, seg = 14): THREE.SphereGeometry => new THREE.SphereGeometry(r, seg, Math.max(6, Math.round(seg * 0.7)));
/** Two eyes with pupils, looking forward. */
function eyes(root: THREE.Object3D, y: number, z: number, spread: number, r: number): void {
  for (const sx of [-1, 1]) {
    add(root, sphere(r, 10), WHITE, sx * spread, y, z);
    add(root, sphere(r * 0.5, 8), BLACK, sx * spread, y + r * 0.1, z + r * 0.7);
  }
}

/** The crab of the key art: periwinkle blue, claws up, sunglasses, eyes on stalks. */
function granchio(): CharView {
  const root = new THREE.Group(), skin = lam(0x6f8cf0, 0.5), dark = lam(0x4f68cf, 0.55);
  const arms: THREE.Group[] = [], pincers: THREE.Group[] = [], legs: THREE.Group[] = [];
  add(root, sphere(0.45, 20), skin, 0, 0.45, 0, [1.25, 0.78, 1.0]);
  add(root, sphere(0.3, 14), lam(0xa9bcff, 0.5), 0, 0.36, 0.2, [1.3, 0.55, 0.8]); // a paler face
  const smile = add(root, new THREE.TorusGeometry(0.1, 0.022, 6, 14, Math.PI), BLACK, 0, 0.36, 0.47); smile.rotation.z = Math.PI;
  // sunglasses: two black lenses in a gold frame, with a bridge
  const lens = new THREE.MeshStandardMaterial({ color: 0x111118, roughness: 0.1, metalness: 0 }), gold = lam(0xf2b632, 0.35);
  for (const sx of [-1, 1]) {
    add(root, new THREE.CylinderGeometry(0.13, 0.13, 0.04, 18), lens, sx * 0.15, 0.55, 0.45).rotation.x = Math.PI / 2;
    add(root, new THREE.TorusGeometry(0.13, 0.022, 6, 18), gold, sx * 0.15, 0.55, 0.47);
    add(root, sphere(0.03, 6), WHITE, sx * 0.15 - 0.05, 0.6, 0.48);
  }
  add(root, new THREE.CylinderGeometry(0.015, 0.015, 0.06, 6), gold, 0, 0.57, 0.47).rotation.z = Math.PI / 2;
  for (const sx of [-1, 1]) {
    // eyes on stalks above the glasses
    add(root, new THREE.CylinderGeometry(0.035, 0.04, 0.3, 8), dark, sx * 0.14, 0.82, 0.1);
    add(root, sphere(0.085, 12), new THREE.MeshStandardMaterial({ color: 0x15151c, roughness: 0.15 }), sx * 0.14, 1.0, 0.1);
    add(root, sphere(0.025, 6), WHITE, sx * 0.14 + 0.03, 1.04, 0.17);
    // claws raised high, on a shoulder joint; the pincer on its own hinge snaps
    const sh = joint(root, sx * 0.49, 0.49, 0.12); arms.push(sh);
    add(sh, new THREE.CylinderGeometry(0.07, 0.08, 0.5, 8), dark, sx * 0.13, 0.21, 0).rotation.z = -sx * 0.55;
    add(sh, sphere(0.22, 14), skin, sx * 0.31, 0.53, 0.04, [0.9, 1.15, 0.8]);
    const hinge = joint(sh, sx * 0.28, 0.67, 0.04); hinge.rotation.z = sx * 0.4; pincers.push(hinge);
    add(hinge, new THREE.ConeGeometry(0.09, 0.26, 8), skin, 0, 0.13, 0);
    for (let k = 0; k < 3; k++) {
      const hip = joint(root, sx * 0.36, 0.29, -0.22 + k * 0.18); legs.push(hip);
      add(hip, new THREE.CylinderGeometry(0.045, 0.035, 0.42, 6), dark, sx * 0.19, -0.095, 0).rotation.z = sx * 1.1;
    }
  }
  const rig = (p: Pose): void => {
    const k = easeK(p);
    arms.forEach((a, i) => { const [rx, rz] = armPose(p, i ? -1 : 1, false, 0.45); ease(a, rx, rz, k); });
    // the pincers snap: fast when it wins or shoves, now and then when it walks
    const snap = p.act === 'win' || p.act === 'shove' || p.act === 'stun' ? Math.abs(Math.sin(p.t * 18)) : Math.max(0, Math.sin(p.t * 3.1)) ** 8;
    pincers.forEach((h, i) => { const sx = i ? -1 : 1; h.rotation.z = sx * (0.4 + snap * 0.7); });
    // six legs scuttle in two alternating sets of three
    legs.forEach((h, i) => { const sx = i < 3 ? 1 : -1, sw = legSwing(p, (i % 2) * Math.PI + (sx > 0 ? 0 : Math.PI)); ease(h, sw, sx * Math.abs(sw) * 0.4, k); });
  };
  return { kind: 'granchio', root, skin, height: 1.35, rig };
}

function pinguino(): CharView {
  const root = new THREE.Group(), skin = lam(0x34426a), orange = lam(0xff9a2e);
  add(root, sphere(0.45, 18), skin, 0, 0.66, 0, [1, 1.4, 0.95]);
  add(root, sphere(0.37, 16), lam(0xf4f1e8), 0, 0.6, 0.25, [0.85, 1.15, 0.6]); // the belly sits proud of the body, so the two never flicker
  const flips: THREE.Group[] = [], feet: THREE.Group[] = [];
  for (const sx of [1, -1]) {
    const sh = joint(root, sx * 0.4, 0.92, 0); flips.push(sh);
    add(sh, sphere(0.2, 10), skin, sx * 0.07, -0.2, 0, [0.35, 1, 0.8]).rotation.z = sx * 0.4;
    const hip = joint(root, sx * 0.15, 0.12, 0.02); feet.push(hip);
    add(hip, sphere(0.13, 10), orange, 0, -0.07, 0.12, [1, 0.4, 1.5]);
  }
  const beak = add(root, new THREE.ConeGeometry(0.09, 0.26, 10), orange, 0, 1.0, 0.46); beak.rotation.x = Math.PI / 2;
  for (const sx of [-1, 1]) add(root, sphere(0.13, 10), lam(0xf4f1e8), sx * 0.14, 1.12, 0.27, [1, 1.1, 0.5]); // white eye patches, readable from above
  eyes(root, 1.13, 0.33, 0.14, 0.075);
  const rig = (p: Pose): void => {
    const k = easeK(p);
    flips.forEach((f, i) => { const [rx, rz] = armPose(p, i ? -1 : 1, true); ease(f, rx, rz, k); });
    feet.forEach((h, i) => ease(h, legSwing(p, i * Math.PI), 0, k));
  };
  return { kind: 'pinguino', root, skin, height: 1.35, rig };
}

function cocco(): CharView {
  const root = new THREE.Group(), skin = lam(0x6b4226);
  add(root, sphere(0.5, 18), skin, 0, 0.5, 0, [1, 0.95, 1]);
  add(root, new THREE.CylinderGeometry(0.33, 0.33, 0.05, 20), lam(0xfff8ea), 0, 0.95, 0);
  const straw = add(root, new THREE.CylinderGeometry(0.035, 0.035, 0.8, 8), lam(0xff5b8a), 0.14, 1.25, 0); straw.rotation.z = -0.3;
  add(root, new THREE.CylinderGeometry(0.015, 0.015, 0.55, 6), lam(0xe8d6b0), -0.15, 1.12, -0.06);
  const umb = add(root, new THREE.ConeGeometry(0.3, 0.16, 10, 1, true), new THREE.MeshStandardMaterial({ color: 0x5ad1ff, roughness: 0.6, side: THREE.DoubleSide }), -0.15, 1.38, -0.06);
  umb.rotation.z = 0.15;
  for (const [x, y] of [[-0.25, 0.75], [0.28, 0.8], [0.05, 0.25]]) add(root, sphere(0.04, 6), lam(0x3b2414), x, y, Math.sqrt(Math.max(0, 0.25 - x * x - (y - 0.5) ** 2)) * 0.98);
  eyes(root, 0.6, 0.43, 0.15, 0.085);
  // stubby feet that patter, little arms, and the straw and umbrella that bob as it runs
  const feet: THREE.Group[] = [], arms: THREE.Group[] = [], cream = lam(0xfff1dc);
  for (const sx of [1, -1]) {
    const hip = joint(root, sx * 0.2, 0.12, 0.05); feet.push(hip);
    add(hip, sphere(0.12, 10), cream, 0, -0.08, 0.08, [1, 0.55, 1.4]);
    const sh = joint(root, sx * 0.46, 0.52, 0.05); arms.push(sh);
    add(sh, sphere(0.08, 8), cream, sx * 0.04, -0.16, 0, [0.8, 1.6, 0.8]);
  }
  const rig = (p: Pose): void => {
    const k = easeK(p);
    feet.forEach((h, i) => ease(h, legSwing(p, i * Math.PI), 0, k));
    arms.forEach((a, i) => { const [rx, rz] = armPose(p, i ? -1 : 1, true); ease(a, rx, rz, k); });
    straw.rotation.z = -0.3 + Math.sin(p.phase * 2) * 0.12 * p.run + (p.act === 'stun' ? Math.sin(p.t * 25) * 0.25 : 0);
    umb.rotation.y += p.dt * (p.act === 'win' ? 14 : 1 + p.run * 5); // the cocktail umbrella spins
  };
  return { kind: 'cocco', root, skin, height: 1.5, rig };
}

function paperella(): CharView {
  const root = new THREE.Group(), skin = lam(0xffd84a), wing = lam(0xf2bd2c), orange = lam(0xff8a2a);
  add(root, sphere(0.45, 18), skin, 0, 0.42, 0, [1.15, 0.8, 1.35]);
  add(root, sphere(0.3, 16), skin, 0, 0.95, 0.18);
  add(root, sphere(0.14, 12), orange, 0, 0.9, 0.48, [1.3, 0.45, 1.4]);
  const tail = add(root, new THREE.ConeGeometry(0.15, 0.32, 10), skin, 0, 0.6, -0.6); tail.rotation.x = -2.2;
  const wings: THREE.Group[] = [], feet: THREE.Group[] = [];
  for (const sx of [1, -1]) {
    const sh = joint(root, sx * 0.44, 0.62, -0.05); wings.push(sh);
    add(sh, sphere(0.22, 12), wing, sx * 0.04, -0.14, 0, [0.3, 0.7, 1.1]);
    const hip = joint(root, sx * 0.18, 0.1, 0.05); feet.push(hip);
    add(hip, sphere(0.12, 10), orange, 0, -0.07, 0.1, [1.1, 0.35, 1.5]);
  }
  eyes(root, 1.03, 0.4, 0.12, 0.065);
  const rig = (p: Pose): void => {
    const k = easeK(p);
    // running, the wings flap; otherwise they follow the pose like arms
    wings.forEach((w, i) => {
      const sx = i ? -1 : 1, [rx, rz] = armPose(p, sx, true, 1.2);
      ease(w, rx, p.act === 'walk' && p.run > 0.3 ? sx * (0.3 + 0.6 * Math.abs(Math.sin(p.t * 16))) : rz, p.act === 'walk' ? 0.6 : k);
    });
    feet.forEach((h, i) => ease(h, legSwing(p, i * Math.PI), 0, k));
    tail.rotation.z = Math.sin(p.t * (p.act === 'win' ? 18 : 5)) * (0.15 + 0.25 * p.run);
  };
  return { kind: 'paperella', root, skin, height: 1.3, rig };
}

function polpo(): CharView {
  const root = new THREE.Group(), skin = lam(0xc77dff), spot = lam(0xe2b8ff);
  add(root, sphere(0.45, 18), skin, 0, 0.88, 0, [1, 1.15, 1]);
  for (const [x, y, z] of [[-0.2, 1.25, -0.25], [0.25, 1.15, -0.28], [0.32, 0.95, 0.18]]) add(root, sphere(0.06, 8), spot, x, y, z);
  const tent: THREE.Group[] = [];
  for (let k = 0; k < 6; k++) {
    const a = k / 6 * Math.PI * 2 + 0.3, arm = new THREE.Group();
    arm.position.set(Math.sin(a) * 0.28, 0.42, Math.cos(a) * 0.28); arm.rotation.order = 'YXZ'; arm.rotation.y = a; root.add(arm); tent.push(arm);
    const seg = add(arm, new THREE.CylinderGeometry(0.06, 0.1, 0.5, 8), skin, 0, -0.12, 0.16); seg.rotation.x = 1.1;
    add(arm, sphere(0.07, 8), skin, 0, -0.22, 0.38);
  }
  eyes(root, 0.95, 0.36, 0.16, 0.11);
  const rig = (p: Pose): void => {
    const k = easeK(p);
    tent.forEach((arm, i) => {
      // a wave runs round the tentacles; running they paddle in turn, winning they fly up
      const wave = Math.sin(p.t * 3.2 + i * 1.05) * 0.18, paddle = Math.sin(p.phase + i * Math.PI / 3) * 0.45 * p.run;
      const lift = p.act === 'win' ? -0.7 + Math.sin(p.t * 14 + i) * 0.25 : p.act === 'stun' ? Math.sin(p.t * 25 + i * 2) * 0.5
        : p.act === 'shove' ? (Math.abs(Math.sin(arm.rotation.y)) < 0.9 && Math.cos(arm.rotation.y) > 0 ? -0.8 : 0.2)
        : p.act === 'carry' ? -0.35 : p.act === 'down' ? 0.5 : 0;
      arm.rotation.x += (wave + paddle + lift - arm.rotation.x) * k;
    });
  };
  return { kind: 'polpo', root, skin, height: 1.45, rig };
}

// ---- Characters made with Hunyuan 3D from the Gemini art, kept in the code ---------------------
// Each model is inlined as text and parsed in place: the hosted page blocks fetch, data: URLs
// included, so it must never be downloaded. Textures load as plain images (allowed), not by fetch.
const modelCache = new Map<string, Promise<THREE.Object3D>>();
/** Parses a model once; every seat gets its own copy with its own material (for the heat glow). */
function loadModel(b64: string): Promise<THREE.Object3D> {
  let p = modelCache.get(b64);
  if (!p) {
    p = new Promise((resolve, reject) => {
      const bin = atob(b64), bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const loader = new GLTFLoader();
      loader.register(parser => { parser.textureLoader = new THREE.TextureLoader(); return { name: 'images-not-fetch' } as unknown as import('three/examples/jsm/loaders/GLTFLoader.js').GLTFLoaderPlugin; });
      loader.parse(bytes.buffer, '', g => resolve(g.scene), reject);
    });
    modelCache.set(b64, p);
  }
  return p;
}
/** Where a model's limbs are, in its own units: x to its left, y up, z forward (the file's
 *  node turn baked in). Each bone hangs from its joint; `weigh` gives a point's bone and how much
 *  that bone moves it (0..1, the rest goes with the body), soft at the joints so nothing tears. */
interface ModelRig {
  bones: { name: 'armL' | 'armR' | 'legL' | 'legR' | 'tail'; at: [number, number, number] }[];
  weigh(x: number, y: number, z: number): [number, number];
}
/** 0 below a, 1 above b, smooth between (a > b turns it round). */
const ss = (a: number, b: number, v: number): number => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const skinned = new WeakMap<THREE.Object3D, THREE.BufferGeometry>();
/** The model's one mesh as a geometry with skin weights for the rig, made once per model. */
function skinGeometry(src: THREE.Object3D, rig: ModelRig): THREE.BufferGeometry {
  const done = skinned.get(src); if (done) return done;
  let mesh: THREE.Mesh | null = null;
  src.updateMatrixWorld(true);
  src.traverse(o => { if (!mesh && (o as THREE.Mesh).isMesh) mesh = o as THREE.Mesh; });
  const m = mesh as unknown as THREE.Mesh;
  const geo = m.geometry.clone(); geo.applyMatrix4(m.matrixWorld); // the file stands its model up with a turn: bake it in
  const pos = geo.attributes.position, n = pos.count;
  const idx = new Uint16Array(n * 4), wt = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const [b, w] = rig.weigh(pos.getX(i), pos.getY(i), pos.getZ(i));
    idx[i * 4] = b; wt[i * 4] = w; wt[i * 4 + 1] = 1 - w; // the rest of the weight stays on the body (bone 0)
  }
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(idx, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(wt, 4));
  skinned.set(src, geo);
  return geo;
}
/** A character from a model file: scaled to `height`, on soft vinyl, its texture optionally
 *  recoloured; with a rig, its arms, legs and tail move like the built characters' limbs. */
function modelChar(kind: CharKind, b64: string, fileHeight: number, height: number, recolor?: (t: THREE.Texture) => THREE.Texture, rigSpec?: ModelRig): CharView {
  const root = new THREE.Group();
  const view: CharView = { kind, root, skin: lam(0xffffff), height };
  loadModel(b64).then(src => {
    let orig: THREE.Texture | null = null;
    src.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh && !orig) orig = (m.material as THREE.MeshStandardMaterial).map; });
    const map = orig as THREE.Texture | null;
    if (map) map.colorSpace = THREE.SRGBColorSpace;
    // keep only the painted colours, on the same soft vinyl as the rest of the cast: the file's
    // metal, roughness and bump maps darken it with no environment to reflect
    const mat = new THREE.MeshStandardMaterial({ map: map ? (recolor ? recolor(map) : map) : null, roughness: 0.5, metalness: 0 });
    view.skin = mat;
    let model: THREE.Object3D;
    if (rigSpec) {
      const geo = skinGeometry(src, rigSpec), body = new THREE.Bone();
      const bones = rigSpec.bones.map(b => { const bone = new THREE.Bone(); bone.position.set(...b.at); body.add(bone); return bone; });
      const sk = new THREE.SkinnedMesh(geo, mat); sk.frustumCulled = false;
      sk.add(body); sk.bind(new THREE.Skeleton([body, ...bones]));
      model = sk;
      const by = (n: string): THREE.Bone | undefined => bones[rigSpec.bones.findIndex(b => b.name === n)];
      const arms = [by('armL'), by('armR')], legs = [by('legL'), by('legR')], tail = by('tail');
      view.rig = (p: Pose): void => {
        const k = easeK(p);
        arms.forEach((a, i) => { if (!a) return; const [rx, rz] = armPose(p, i ? -1 : 1, true); ease(a, rx, rz, k); });
        legs.forEach((l, i) => { if (l) ease(l, legSwing(p, i * Math.PI), 0, k); });
        if (tail) tail.rotation.y = Math.sin(p.t * (p.act === 'win' ? 14 : 4) + 0.5) * (0.18 + 0.3 * p.run) + (p.act === 'stun' ? Math.sin(p.t * 25) * 0.3 : 0);
      };
    } else {
      model = src.clone(true);
      model.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) m.material = mat; });
    }
    model.scale.setScalar(height / fileHeight);
    root.add(model);
  }).catch(e => { console.error(`The ${kind} model did not load`, e); });
  return view;
}

/** The gelato's limbs: little arms down the sides of the cone, two stubby feet under it. The
 *  cone narrows downward, so an arm is what lies past the cone's edge at that height. */
const GELATO_RIG: ModelRig = {
  bones: [{ name: 'armL', at: [0.24, 0.44, 0] }, { name: 'armR', at: [-0.24, 0.44, 0] }, { name: 'legL', at: [0.07, 0.11, 0] }, { name: 'legR', at: [-0.07, 0.11, 0] }],
  weigh(x, y) {
    const cone = 0.13 + 0.2 * y, arm = ss(cone + 0.01, cone + 0.05, Math.abs(x)) * ss(0.46, 0.4, y) * ss(0.04, 0.08, y);
    if (arm > 0) return [x > 0 ? 1 : 2, arm];
    const foot = ss(0.12, 0.08, y);
    return foot > 0 ? [x > 0 ? 3 : 4, foot] : [0, 0];
  },
};
/** The crocodile's limbs: arms out from the shoulders, legs under the belly, a tail behind. */
const COCCODRILLO_RIG: ModelRig = {
  bones: [{ name: 'armL', at: [0.21, 0.5, 0] }, { name: 'armR', at: [-0.21, 0.5, 0] }, { name: 'legL', at: [0.09, 0.3, 0] }, { name: 'legR', at: [-0.09, 0.3, 0] }, { name: 'tail', at: [0, 0.32, -0.18] }],
  weigh(x, y, z) {
    const ax = Math.abs(x);
    const arm = ss(0.19, 0.23, ax) * ss(0.56, 0.5, y) * ss(0.1, 0.15, y);
    if (arm > 0) return [x > 0 ? 1 : 2, arm];
    const tail = ss(-0.16, -0.26, z) * ss(0.5, 0.42, y);
    if (tail > 0) return [5, tail];
    const leg = ss(0.32, 0.24, y) * ss(-0.24, -0.16, z);
    return leg > 0 ? [x > 0 ? 3 : 4, leg] : [0, 0];
  },
};

// One model, four flavours: the pink of the painted texture is turned to the seat's colour, pixel
// by pixel, keeping the shading Hunyuan painted. The cone and the eyes are left alone: the pink
// sits at hue 350-8 degrees, the biscuit at 24-30, and the change fades out between 8 and 16.
const PINK = { s: 0.4, v: 0.83 }; // the texture's average pink
const hdMaps = new Map<number, THREE.Texture>();
function rgbToHsv(r: number, g: number, b: number): [number, number, number] {
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  let h = 0;
  if (d > 0) h = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, mx > 0 ? d / mx : 0, mx];
}
function hsvToRgb(h: number, s: number, v: number): [number, number, number] {
  const f = (n: number): number => { const k = (n + h / 60) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); };
  return [f(5), f(3), f(1)];
}
/** The texture for a seat: a copy with the pink turned to the seat's colour. */
function hdMapFor(seat: number, src: THREE.Texture): THREE.Texture {
  const done = hdMaps.get(seat); if (done) return done;
  const img = src.image as HTMLImageElement, c = document.createElement('canvas');
  c.width = img.width; c.height = img.height;
  const g = c.getContext('2d')!; g.drawImage(img, 0, 0);
  const data = g.getImageData(0, 0, c.width, c.height), px = data.data;
  const hex = PCOL[seat], [th, ts, tv] = rgbToHsv((hex >> 16 & 255) / 255, (hex >> 8 & 255) / 255, (hex & 255) / 255); // in sRGB, like the texture
  for (let i = 0; i < px.length; i += 4) {
    const r = px[i] / 255, gg = px[i + 1] / 255, b = px[i + 2] / 255;
    const [h, sat, v] = rgbToHsv(r, gg, b);
    if (sat < 0.12) continue; // whites, greys and the black eyes
    const dist = Math.min(Math.abs(h - 2), 360 - Math.abs(h - 2)); // degrees from the pink
    const w = dist <= 6 ? 1 : dist >= 14 ? 0 : 1 - (dist - 6) / 8;
    if (w === 0) continue;
    const [nr, ng, nb] = hsvToRgb(th, Math.min(1, sat * ts / PINK.s), Math.min(1, v * tv / PINK.v));
    px[i] = (r + (nr - r) * w) * 255; px[i + 1] = (gg + (ng - gg) * w) * 255; px[i + 2] = (b + (nb - b) * w) * 255;
  }
  g.putImageData(data, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.flipY = src.flipY; t.wrapS = src.wrapS; t.wrapT = src.wrapT; t.colorSpace = THREE.SRGBColorSpace;
  hdMaps.set(seat, t);
  return t;
}
const gelato = (seat: number): CharView => modelChar('gelato', gelatoData, 1.166, 1.95, t => hdMapFor(seat, t), GELATO_RIG);
/** A copy of a texture with livelier colours: Hunyuan bakes some shade into its paint, which reads dull. */
const vividMaps = new Map<THREE.Texture, THREE.Texture>();
function vivid(src: THREE.Texture, sat: number, val: number): THREE.Texture {
  const done = vividMaps.get(src); if (done) return done;
  const img = src.image as HTMLImageElement, c = document.createElement('canvas');
  c.width = img.width; c.height = img.height;
  const g = c.getContext('2d')!; g.drawImage(img, 0, 0);
  const data = g.getImageData(0, 0, c.width, c.height), px = data.data;
  for (let i = 0; i < px.length; i += 4) {
    const [h, s0, v] = rgbToHsv(px[i] / 255, px[i + 1] / 255, px[i + 2] / 255);
    if (s0 < 0.08) continue; // the black glasses and the whites stay as they are
    const [r, gg, b] = hsvToRgb(h, Math.min(1, s0 * sat), Math.min(1, v * val));
    px[i] = r * 255; px[i + 1] = gg * 255; px[i + 2] = b * 255;
  }
  g.putImageData(data, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.flipY = src.flipY; t.wrapS = src.wrapS; t.wrapT = src.wrapT; t.colorSpace = THREE.SRGBColorSpace;
  vividMaps.set(src, t);
  return t;
}
/** The crocodile of the key art: green, upright, sunglasses and a straw hat. Always green. */
const coccodrillo = (): CharView => modelChar('coccodrillo', coccodrilloData, 1.126, 1.6, t => vivid(t, 1.3, 1.08), COCCODRILLO_RIG);

const BUILD: Record<CharKind, (seat: number) => CharView> = { gelato, granchio, coccodrillo, pinguino, cocco, paperella, polpo };
/** One of every character for a seat; the seat shows the one its player picked. */
export function buildCast(seat: number): Record<CharKind, CharView> {
  const out = {} as Record<CharKind, CharView>;
  for (const k of Object.keys(BUILD) as CharKind[]) out[k] = BUILD[k](seat);
  return out;
}
