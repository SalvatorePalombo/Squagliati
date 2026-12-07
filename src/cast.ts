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
    // claws raised high
    const arm = add(root, new THREE.CylinderGeometry(0.07, 0.08, 0.5, 8), dark, sx * 0.62, 0.7, 0.12); arm.rotation.z = -sx * 0.55;
    add(root, sphere(0.22, 14), skin, sx * 0.8, 1.02, 0.16, [0.9, 1.15, 0.8]);
    const pin = add(root, new THREE.ConeGeometry(0.09, 0.26, 8), skin, sx * 0.72, 1.28, 0.16); pin.rotation.z = sx * 0.4;
    for (let k = 0; k < 3; k++) { const leg = add(root, new THREE.CylinderGeometry(0.045, 0.035, 0.42, 6), dark, sx * 0.55, 0.2, -0.22 + k * 0.18); leg.rotation.z = sx * 1.1; }
  }
  return { kind: 'granchio', root, skin, height: 1.35 };
}

function pinguino(): CharView {
  const root = new THREE.Group(), skin = lam(0x34426a), orange = lam(0xff9a2e);
  add(root, sphere(0.45, 18), skin, 0, 0.66, 0, [1, 1.4, 0.95]);
  add(root, sphere(0.37, 16), lam(0xf4f1e8), 0, 0.6, 0.2, [0.85, 1.15, 0.6]);
  for (const sx of [-1, 1]) {
    const fl = add(root, sphere(0.2, 10), skin, sx * 0.47, 0.72, 0, [0.35, 1, 0.8]); fl.rotation.z = sx * 0.4;
    add(root, sphere(0.13, 10), orange, sx * 0.15, 0.05, 0.14, [1, 0.4, 1.5]);
  }
  const beak = add(root, new THREE.ConeGeometry(0.09, 0.26, 10), orange, 0, 1.0, 0.46); beak.rotation.x = Math.PI / 2;
  for (const sx of [-1, 1]) add(root, sphere(0.13, 10), lam(0xf4f1e8), sx * 0.14, 1.12, 0.27, [1, 1.1, 0.5]); // white eye patches, readable from above
  eyes(root, 1.13, 0.33, 0.14, 0.075);
  return { kind: 'pinguino', root, skin, height: 1.35 };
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
  return { kind: 'cocco', root, skin, height: 1.5 };
}

function paperella(): CharView {
  const root = new THREE.Group(), skin = lam(0xffd84a), wing = lam(0xf2bd2c), orange = lam(0xff8a2a);
  add(root, sphere(0.45, 18), skin, 0, 0.42, 0, [1.15, 0.8, 1.35]);
  add(root, sphere(0.3, 16), skin, 0, 0.95, 0.18);
  add(root, sphere(0.14, 12), orange, 0, 0.9, 0.48, [1.3, 0.45, 1.4]);
  const tail = add(root, new THREE.ConeGeometry(0.15, 0.32, 10), skin, 0, 0.6, -0.6); tail.rotation.x = -2.2;
  for (const sx of [-1, 1]) add(root, sphere(0.22, 12), wing, sx * 0.48, 0.48, -0.05, [0.3, 0.7, 1.1]);
  eyes(root, 1.03, 0.4, 0.12, 0.065);
  return { kind: 'paperella', root, skin, height: 1.3 };
}

function polpo(): CharView {
  const root = new THREE.Group(), skin = lam(0xc77dff), spot = lam(0xe2b8ff);
  add(root, sphere(0.45, 18), skin, 0, 0.88, 0, [1, 1.15, 1]);
  for (const [x, y, z] of [[-0.2, 1.25, -0.25], [0.25, 1.15, -0.28], [0.32, 0.95, 0.18]]) add(root, sphere(0.06, 8), spot, x, y, z);
  for (let k = 0; k < 6; k++) {
    const a = k / 6 * Math.PI * 2 + 0.3, arm = new THREE.Group();
    arm.position.set(Math.sin(a) * 0.28, 0.42, Math.cos(a) * 0.28); arm.rotation.y = a; root.add(arm);
    const seg = add(arm, new THREE.CylinderGeometry(0.06, 0.1, 0.5, 8), skin, 0, -0.12, 0.16); seg.rotation.x = 1.1;
    add(arm, sphere(0.07, 8), skin, 0, -0.22, 0.38);
  }
  eyes(root, 0.95, 0.36, 0.16, 0.11);
  return { kind: 'polpo', root, skin, height: 1.45 };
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
/** A character from a model file: scaled to `height`, on soft vinyl, its texture optionally recoloured. */
function modelChar(kind: CharKind, b64: string, fileHeight: number, height: number, recolor?: (t: THREE.Texture) => THREE.Texture): CharView {
  const root = new THREE.Group();
  const view: CharView = { kind, root, skin: lam(0xffffff), height };
  loadModel(b64).then(src => {
    const model = src.clone(true);
    model.traverse(o => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      // keep only the painted colours, on the same soft vinyl as the rest of the cast: the file's
      // metal, roughness and bump maps darken it with no environment to reflect
      const orig = (m.material as THREE.MeshStandardMaterial).map;
      if (orig) orig.colorSpace = THREE.SRGBColorSpace;
      const mat = new THREE.MeshStandardMaterial({ map: orig ? (recolor ? recolor(orig) : orig) : null, roughness: 0.5, metalness: 0 });
      m.material = mat; view.skin = mat;
    });
    model.scale.setScalar(height / fileHeight);
    root.add(model);
  }).catch(e => { console.error(`The ${kind} model did not load`, e); });
  return view;
}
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
const gelato = (seat: number): CharView => modelChar('gelato', gelatoData, 1.166, 1.95, t => hdMapFor(seat, t));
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
const coccodrillo = (): CharView => modelChar('coccodrillo', coccodrilloData, 1.126, 1.6, t => vivid(t, 1.3, 1.08));

const BUILD: Record<CharKind, (seat: number) => CharView> = { gelato, granchio, coccodrillo, pinguino, cocco, paperella, polpo };
/** One of every character for a seat; the seat shows the one its player picked. */
export function buildCast(seat: number): Record<CharKind, CharView> {
  const out = {} as Record<CharKind, CharView>;
  for (const k of Object.keys(BUILD) as CharKind[]) out[k] = BUILD[k](seat);
  return out;
}
