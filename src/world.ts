// The 3D beach (three.js): island, sea, shade decals, clouds, the umbrella, the gelati and their
// drips. syncWorld copies the game state onto the meshes each frame.
import * as THREE from 'three';
import { tune } from './config';
import { params } from './hook';
import { H, W, world } from './screen';
import { PCOL, PDARK } from './game/palette';
import { buildCast, type CharView } from './cast';
import { MAX_DRIPS } from './game/sim';
import type { CharKind, FxName, Player, State } from './game/types';

const CHEAP = params.get('render') === 'cheap'; // a headless shot or check: 3D draws cheap
// The look follows the key art: a toy island of warm yellow sand with a thick rounded edge,
// saturated turquoise sea with a pale shallow halo, little white wave strokes, a puffy cloud,
// a red and white umbrella, plump starfish and shells.
const SEA = 0x1cc0cc, SAND = 0xf9c65a, SEA_Y = -0.65; // the water sits well below the sand: a thick toy rim shows
export const renderer = new THREE.WebGLRenderer({ canvas: world, antialias: !CHEAP });
renderer.setClearColor(SEA);
export function sizeRenderer(cw: number, ch: number): void {
  renderer.setPixelRatio(CHEAP ? 0.5 : Math.min(devicePixelRatio || 1, 2));
  renderer.setSize(cw, ch, false);
  // fill any shape of screen: narrower than 16:9 widens the view so the whole beach stays in
  const aspect = cw / ch, half16 = Math.atan(Math.tan(THREE.MathUtils.degToRad(20)) * 16 / 9);
  camera.aspect = aspect;
  camera.fov = Math.max(40, THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(half16) / aspect)));
  camera.updateProjectionMatrix();
}

const scene3 = new THREE.Scene();
scene3.fog = new THREE.Fog(SEA, 34, 70);
const camera = new THREE.PerspectiveCamera(40, W / H, 0.1, 200);
const CAM = new THREE.Vector3(0, 15.2, 15.4);
camera.position.copy(CAM); camera.lookAt(0, 0, -0.2);
/** A close camera for the showcase scene (a check and a look at the cast; players never see it). */
export function closeCamera(): void { CAM.set(0, 2.6, 6.4); camera.position.copy(CAM); camera.lookAt(0, 0.95, 0); }
scene3.add(new THREE.HemisphereLight(0xfff6e6, 0xf6d49a, 1.35)); // warm bounce from the sand: a cyan one muddied the warm colours
const sunLight = new THREE.DirectionalLight(0xffe6bd, 1.55); scene3.add(sunLight);
const fill = new THREE.DirectionalLight(0xfff8f0, 0.9); fill.position.set(-6, 8, 14); scene3.add(fill); // soft front light: faces read from the camera

function canvasTex(w: number, h: number, paint: (g: CanvasRenderingContext2D, w: number, h: number) => void): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d')!, w, h);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
/** A soft round spot: white in the middle, fading at the rim from `from` (0..1) outwards. */
function spotTex(from: number, inner = 'rgba(255,255,255,1)'): THREE.CanvasTexture {
  return canvasTex(128, 128, (g, w) => {
    const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    gr.addColorStop(0, inner); gr.addColorStop(from, inner); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, w);
  });
}
const std = (c: number, rough = 0.8, extra: THREE.MeshStandardMaterialParameters = {}): THREE.MeshStandardMaterial =>
  new THREE.MeshStandardMaterial({ color: c, roughness: rough, metalness: 0, ...extra });

// the sea, its shallow halo and the island's shadow on it
const sea = new THREE.Mesh(new THREE.PlaneGeometry(220, 220), std(SEA, 0.6));
sea.rotation.x = -Math.PI / 2; sea.position.y = SEA_Y; scene3.add(sea);
let waves: THREE.Mesh[] = [];
const waveMat = new THREE.MeshBasicMaterial({ color: 0xf2ffff, transparent: true, opacity: 0.9 });
function crescent(): THREE.ShapeGeometry {
  const sh = new THREE.Shape(); sh.moveTo(-0.7, 0);
  sh.quadraticCurveTo(0, 0.42, 0.7, 0.05); sh.quadraticCurveTo(0, 0.2, -0.7, 0);
  return new THREE.ShapeGeometry(sh, 8);
}
function buildIsland(): void {
  const R = tune.arenaRadius;
  // a shadow cast on the water to the left, then the pale shallow water around the island
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(R + 0.6, 64), new THREE.MeshBasicMaterial({ color: 0x0b7f8c, map: spotTex(0.7), transparent: true, opacity: 0.55, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.set(-2.4, SEA_Y + 0.01, 0.6); scene3.add(shadow);
  const halo = new THREE.Mesh(new THREE.CircleGeometry(R + 3.2, 64), new THREE.MeshBasicMaterial({ color: 0x9df3ee, map: spotTex(0.72), transparent: true, opacity: 0.75, depthWrite: false }));
  halo.rotation.x = -Math.PI / 2; halo.position.y = SEA_Y + 0.015; scene3.add(halo);
  // the island: a flat top with a thick rounded rim, like a disc of modelling clay
  const pts: THREE.Vector2[] = [new THREE.Vector2(0.001, 0)];
  const rr = 0.42;
  for (let k = 0; k <= 10; k++) { const a = k / 10 * Math.PI / 2; pts.push(new THREE.Vector2(R + 0.05 - rr + Math.sin(a) * rr, -rr + Math.cos(a) * rr)); }
  pts.push(new THREE.Vector2(R + 0.12, -0.75), new THREE.Vector2(R + 0.2, -1.2), new THREE.Vector2(0.001, -1.2));
  const island = new THREE.Mesh(new THREE.LatheGeometry(pts.reverse(), 96), std(SAND, 0.9)); // profile bottom-up, so the faces point outwards
  scene3.add(island);
  // a lighter wet line where the sand meets the water
  const line = new THREE.Mesh(new THREE.TorusGeometry(R + 0.16, 0.07, 6, 96), std(0xfbe3a3, 0.7));
  line.rotation.x = Math.PI / 2; line.position.y = SEA_Y; scene3.add(line);
  // little white wave strokes floating round the island
  const geo = crescent();
  waves = [[-0.2, 3.2], [0.55, 2.1], [1.25, 3.6], [2.05, 2.4], [2.6, 4.2], [3.3, 2.0], [4.1, 3.4], [4.9, 2.6], [5.6, 3.9]].map(([a, d]) => {
    const m = new THREE.Mesh(geo, waveMat); const r = R + d;
    m.rotation.x = -Math.PI / 2; m.rotation.z = -a + Math.PI / 2; m.position.set(Math.cos(a) * r, SEA_Y + 0.03, Math.sin(a) * r);
    m.userData = { a, r, k: Math.random() * 6 }; scene3.add(m); return m;
  });
}
buildIsland();

// starfish and shells, plump and toy-like, kept off the middle of the arena
function starShape(r1: number, r2: number): THREE.Shape {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 + Math.PI / 2, r = i % 2 ? r2 : r1; if (i) s.lineTo(Math.cos(a) * r, Math.sin(a) * r); else s.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
  s.closePath(); return s;
}
const starGeo = new THREE.ExtrudeGeometry(starShape(0.46, 0.2), { depth: 0.06, bevelEnabled: true, bevelThickness: 0.07, bevelSize: 0.07, bevelSegments: 3 });
const dotGeo = new THREE.SphereGeometry(0.03, 6, 4), dotMat = std(0xfff1d6, 0.6);
function starfish(x: number, z: number, c: number, rot: number, s = 1): void {
  const g = new THREE.Group(); g.position.set(x, 0.06, z); g.rotation.y = rot; g.scale.setScalar(s);
  const m = new THREE.Mesh(starGeo, std(c, 0.55)); m.rotation.x = -Math.PI / 2; g.add(m);
  for (let k = 0; k < 5; k++) for (const d of [0.16, 0.3]) {
    const a = k * Math.PI * 2 / 5 + Math.PI / 2, dot = new THREE.Mesh(dotGeo, dotMat);
    dot.position.set(Math.cos(a) * d, 0.13, -Math.sin(a) * d); g.add(dot);
  }
  scene3.add(g);
}
const scallopTex = canvasTex(128, 16, (g, w, h) => { g.fillStyle = '#f8dcb4'; g.fillRect(0, 0, w, h); g.fillStyle = '#e9a86a'; for (let i = 0; i < 9; i++) g.fillRect(i * w / 9, 0, 3, h); });
function scallop(x: number, z: number, rot: number): void {
  const m = new THREE.Mesh(new THREE.SphereGeometry(0.42, 18, 8, 0, Math.PI, 0, Math.PI / 2), std(0xffffff, 0.6, { map: scallopTex, side: THREE.DoubleSide }));
  m.scale.set(1, 0.55, 1); m.position.set(x, 0.02, z); m.rotation.y = rot; scene3.add(m);
  const hinge = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.08, 0.1), std(0xf0c99a, 0.6)); hinge.position.set(x, 0.04, z); hinge.rotation.y = rot; scene3.add(hinge);
}
const conchTex = canvasTex(64, 64, (g, w, h) => { g.fillStyle = '#eef2f8'; g.fillRect(0, 0, w, h); for (let i = 0; i < 40; i++) { g.fillStyle = i % 3 ? '#4a6fb0' : '#c9a26a'; g.beginPath(); g.arc((i * 37) % w, (i * 23) % h, 2.5, 0, 7); g.fill(); } });
function conch(x: number, z: number, rot: number): void {
  const g = new THREE.Group(); g.position.set(x, 0.2, z); g.rotation.set(0, rot, Math.PI / 2 - 0.15);
  const mat = std(0xffffff, 0.5, { map: conchTex });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 10), mat); body.scale.set(1, 1.2, 1); g.add(body);
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.42, 14), mat); tip.position.y = 0.36; g.add(tip);
  scene3.add(g);
}
starfish(-6.2, 2.2, 0xd8304a, 0.3); starfish(-4.6, -1.4, 0xf07a2e, 1.1); starfish(2.6, -1.9, 0xe8505e, 0.6, 0.75);
starfish(6.1, 0.2, 0xf07a2e, 2.0); starfish(5.2, 5.6, 0xd8304a, 0.9, 0.85); starfish(-2.2, -6.9, 0xf07a2e, 2.6, 0.8);
scallop(6.6, -3.5, 0.5); scallop(-5.6, 4.8, -0.8); conch(7.3, -2.0, 0.4); conch(-1.6, 1.6, 2.2); conch(-7.2, -2.6, 1.4);

// shade decals and their casters: the shade is darker warm sand with a slightly soft rim
const shadeMat = new THREE.MeshBasicMaterial({ color: 0x7a4206, map: spotTex(0.86), transparent: true, opacity: 0.34, depthWrite: false });
function shadeDecal(): THREE.Mesh { const m = new THREE.Mesh(new THREE.CircleGeometry(1, 48), shadeMat); m.rotation.x = -Math.PI / 2; m.position.y = 0.02; m.renderOrder = 1; scene3.add(m); return m; }
function makeCloud(): THREE.Group {
  const g = new THREE.Group(), mat = std(0xfffdf8, 0.95, { transparent: true, opacity: 0.72, depthWrite: false });
  [[0, 0, 0, 1.05], [1.0, -0.2, 0.15, 0.8], [-1.0, -0.25, -0.05, 0.85], [0.35, 0.45, -0.25, 0.8], [-0.4, 0.3, 0.3, 0.7], [0.1, -0.35, 0.6, 0.75]].forEach(([x, y, z, r]) => {
    const s = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 14), mat); s.position.set(x, y, z); g.add(s);
  });
  scene3.add(g); return g;
}
const cloudViews = [0, 1].map(() => ({ decal: shadeDecal(), body: makeCloud() }));
// the umbrella: a domed canopy in red and white panels on a white pole
const stripeTex = canvasTex(256, 8, (g, w, h) => { for (let i = 0; i < 12; i++) { g.fillStyle = i % 2 ? '#fbf6ee' : '#e8403e'; g.fillRect(i * w / 12, 0, w / 12, h); } });
const umb = new THREE.Group();
{
  const white = std(0xf8f4ec, 0.5);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.55, 10), white); pole.position.y = 1.27; umb.add(pole);
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(1.65, 32, 10, 0, Math.PI * 2, 0, 1.05), std(0xffffff, 0.55, { map: stripeTex, side: THREE.DoubleSide }));
  canopy.scale.y = 0.6; canopy.position.y = 1.95; umb.add(canopy);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), white); knob.position.y = 2.98; umb.add(knob);
}
scene3.add(umb);
const umbDecal = shadeDecal();

// the cast: every seat holds one of each character and shows the one its player picked,
// with a ring in the seat's colour at their feet, a puddle and a splash
interface SeatView {
  g: THREE.Group; body: THREE.Group; cast: Record<CharKind, CharView>;
  ring: THREE.Mesh; ringM: THREE.MeshBasicMaterial; puddle: THREE.Mesh;
  splash: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>; splashT: number;
  /** A soft dark blob under the character: grounds it on the sand, shrinks as it lifts. */
  shadow: THREE.Mesh;
}
const shadowGeo = new THREE.CircleGeometry(0.62, 24);
const shadowMat = new THREE.MeshBasicMaterial({ map: canvasTex(64, 64, (g, w) => {
  const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
  gr.addColorStop(0, 'rgba(60,35,10,.55)'); gr.addColorStop(0.6, 'rgba(60,35,10,.3)'); gr.addColorStop(1, 'rgba(60,35,10,0)');
  g.fillStyle = gr; g.fillRect(0, 0, w, w);
}), transparent: true, depthWrite: false });
function makeSeat(i: number): SeatView {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const cast = buildCast(i);
  for (const c of Object.values(cast)) { c.root.visible = false; body.add(c.root); }
  const ringM = new THREE.MeshBasicMaterial({ color: PCOL[i], transparent: true, opacity: 0.9, depthWrite: false });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.56, 0.7, 32), ringM); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.03; g.add(ring);
  const puddle = new THREE.Mesh(new THREE.CircleGeometry(0.85, 20), new THREE.MeshLambertMaterial({ color: PCOL[i] }));
  puddle.rotation.x = -Math.PI / 2; puddle.position.y = 0.025; puddle.scale.set(1.2, 0.8, 1); g.add(puddle);
  const splash = new THREE.Mesh(new THREE.RingGeometry(0.4, 0.6, 24), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8 }));
  splash.rotation.x = -Math.PI / 2; splash.visible = false; scene3.add(splash);
  const shadow = new THREE.Mesh(shadowGeo, shadowMat); shadow.rotation.x = -Math.PI / 2; shadow.renderOrder = 2; scene3.add(shadow);
  scene3.add(g);
  return { g, body, cast, ring, ringM, puddle, splash, splashT: 0, shadow };
}
const models = [0, 1, 2, 3].map(makeSeat);

/** How fresh a character still is, 0..1: in Ombra contesa they wilt as they melt or cook. */
function freshness(p: Player, st: State): number { return st.mode === 'ombra' && p.hpMax > 0 ? Math.max(0, Math.min(1, p.hp / p.hpMax)) : 1; }
/** The top of a character's head above the sand (lift not included). */
export function charTop(p: Player, st: State): number {
  return models[p.i].cast[p.char].height * (0.72 + 0.28 * freshness(p, st));
}
// drips left on the sand
const dripGeo = new THREE.CircleGeometry(1, 10);
const dripMats = PCOL.map(c => new THREE.MeshLambertMaterial({ color: c }));
const dripPool: THREE.Mesh[] = [];
for (let i = 0; i < MAX_DRIPS; i++) { const m = new THREE.Mesh(dripGeo, dripMats[0]); m.rotation.x = -Math.PI / 2; m.position.y = 0.015; m.visible = false; scene3.add(m); dripPool.push(m); }

// the balloon: a shiny rubber ball with a knot, on a string to its holder
const balloon = new THREE.Group();
const balloonMat = new THREE.MeshPhongMaterial({ color: 0xff4f6d, shininess: 90, specular: 0xffffff });
const balloonBall = new THREE.Mesh(new THREE.SphereGeometry(0.5, 20, 16), balloonMat); balloonBall.scale.y = 1.15; balloon.add(balloonBall);
const knot = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.14, 8), balloonMat); knot.position.y = -0.6; balloon.add(knot);
scene3.add(balloon);
const stringGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
const stringLine = new THREE.Line(stringGeo, new THREE.LineBasicMaterial({ color: 0x5a3a2a }));
scene3.add(stringLine);
function syncBalloon(st: State): void {
  const bl = st.balloon, h = bl ? st.players[bl.holder] : null;
  balloon.visible = stringLine.visible = !!(bl && h && st.mode === 'palloncino');
  if (!bl || !h) return;
  const m = models[h.i], f = bl.t / bl.fuse, t = st.t;
  const top = m.g.position.y + charTop(h, st) + 0.1;
  const wob = f > 0.7 ? Math.sin(t * (20 + f * 40)) * 0.06 * f : 0;
  const s = 0.7 + 0.9 * f + wob;
  balloon.position.set(h.x + Math.sin(t * 2) * 0.15, top + 1.1 + s * 0.4 + Math.sin(t * 3) * 0.08, h.z - 0.2);
  balloon.scale.setScalar(s);
  balloonMat.color.setHSL(0.97, 0.85, 0.62 - f * 0.12);
  const pos = stringGeo.attributes.position as THREE.BufferAttribute;
  pos.setXYZ(0, h.x, top - 0.1, h.z); pos.setXYZ(1, balloon.position.x, balloon.position.y - 0.6 * s, balloon.position.z); pos.needsUpdate = true;
}

/** A splash ring where a gelato fell into the sea. */
export function splashAt(p: Player): void {
  const m = models[p.i]; m.splash.visible = true; m.splash.position.set(p.x, SEA_Y + 0.05, p.z); m.splashT = 0;
}

// ---- Effects: sprinkles, sand puffs, sweat and camera shake. Visual only: never gameplay,
// so they use Math.random and never the game's rng.
interface Bit { m: THREE.Mesh; vx: number; vy: number; vz: number; life: number; max: number; spin: number; grav: number; grow: number }
const sprinkleGeo = new THREE.BoxGeometry(0.05, 0.05, 0.2);
const puffGeo = new THREE.SphereGeometry(0.12, 8, 6);
const dropGeo = new THREE.SphereGeometry(0.055, 6, 4);
const SPRINKLES = [0xff5b8a, 0x5ad1ff, 0xfff15a, 0x7bf07b, 0xffffff, 0xb07bff];
const matCache = new Map<number, THREE.MeshLambertMaterial>();
const matFor = (c: number): THREE.MeshLambertMaterial => {
  let m = matCache.get(c); if (!m) { m = new THREE.MeshLambertMaterial({ color: c, transparent: true }); matCache.set(c, m); } return m;
};
const bits: Bit[] = [];
let shake = 0;
function spawn(geo: THREE.BufferGeometry, color: number, x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, grav: number, grow = 0): void {
  let b = bits.find(q => q.life <= 0);
  if (!b) {
    if (bits.length >= 160) return;
    b = { m: new THREE.Mesh(geo, matFor(color)), vx: 0, vy: 0, vz: 0, life: 0, max: 1, spin: 0, grav: 0, grow: 0 }; scene3.add(b.m); bits.push(b);
  }
  b.m.geometry = geo; b.m.material = matFor(color); b.m.visible = true; b.m.position.set(x, y, z); b.m.scale.setScalar(1);
  b.m.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
  Object.assign(b, { vx, vy, vz, life, max: life, spin: (Math.random() - 0.5) * 20, grav, grow });
}
function burst(x: number, y: number, z: number, n: number, colors: number[], speed: number): void {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, sp = speed * (0.5 + Math.random() * 0.7);
    spawn(sprinkleGeo, colors[i % colors.length], x, y, z, Math.cos(a) * sp, 3 + Math.random() * 4, Math.sin(a) * sp, 0.6 + Math.random() * 0.4, 16);
  }
}
/** Dresses up a moment from the match. */
export function fx(name: FxName, a: Player, b?: Player): void {
  if (name === 'hit' && b) {
    burst((a.x + b.x) / 2, 1.3, (a.z + b.z) / 2, 16, SPRINKLES, 5);
    shake = Math.max(shake, tune.shakeOnHit);
  } else if (name === 'shove') {
    for (let i = 0; i < 4; i++) spawn(puffGeo, 0xfff3d6, a.x - a.fx * 0.4 + (Math.random() - 0.5) * 0.4, 0.15, a.z - a.fz * 0.4 + (Math.random() - 0.5) * 0.4, -a.fx * 1.5, 0.6, -a.fz * 1.5, 0.3, 0, 1.6);
  } else if (name === 'pop') {
    const y = 1.6 + a.lift * 1.6 + 2.2;
    burst(a.x, y, a.z, 26, [0xff4f6d, 0xff4f6d, 0xffd23f, 0xffffff], 6);
    shake = Math.max(shake, tune.shakeOnHit * 1.6);
  } else if (name === 'pass') {
    burst(a.x, 2.2, a.z, 8, [0xff4f6d, 0xffffff], 2.5);
  } else if (name === 'melted') {
    burst(a.x, 0.8, a.z, 20, [PCOL[a.i], PCOL[a.i], 0xffffff], 3.5);
    shake = Math.max(shake, tune.shakeOnHit * 0.6);
  }
}
function updateFx(st: State): void {
  const dt = 1 / 60;
  for (const b of bits) {
    if (b.life <= 0) continue;
    b.life -= dt;
    if (b.life <= 0) { b.m.visible = false; continue; }
    b.vy -= b.grav * dt; b.m.position.x += b.vx * dt; b.m.position.y += b.vy * dt; b.m.position.z += b.vz * dt;
    if (b.m.position.y < 0.03) { b.m.position.y = 0.03; b.vy *= -0.3; b.vx *= 0.6; b.vz *= 0.6; }
    b.m.rotation.x += b.spin * dt; b.m.rotation.y += b.spin * 0.7 * dt;
    const k = b.life / b.max;
    if (b.grow) b.m.scale.setScalar(1 + (1 - k) * b.grow);
    (b.m.material as THREE.MeshLambertMaterial).opacity = 1; b.m.scale.multiplyScalar(k < 0.3 ? Math.max(0.05, k / 0.3) : 1);
  }
  // sweat: a gelato out in the sun throws off little drops
  if (st.phase === 'fight' && !(st.hitstop && st.hitstop > 0)) for (const p of st.players) {
    if (!p.alive || p.inShade || p.sea > 0 || Math.random() > 0.07) continue;
    const top = charTop(p, st) - 0.1, a = Math.random() * Math.PI * 2;
    spawn(dropGeo, 0xc9f0ff, p.x + Math.cos(a) * 0.3, top, p.z + Math.sin(a) * 0.3, Math.cos(a) * 1.2, 2.2, Math.sin(a) * 1.2, 0.5, 9);
  }
  camera.position.set(CAM.x + (Math.random() - 0.5) * shake, CAM.y + (Math.random() - 0.5) * shake, CAM.z + (Math.random() - 0.5) * shake * 0.5);
  shake *= 0.86; if (shake < 0.01) shake = 0;
}

const v3 = new THREE.Vector3();
/** A world point on the overlay, in logical pixels. */
export function toScreen(x: number, y: number, z: number): [number, number] { v3.set(x, y, z).project(camera); return [(v3.x + 1) / 2 * W, (1 - v3.y) / 2 * H]; }

function syncSeat(m: SeatView, p: Player, st: State, t: number): void {
  m.g.visible = true;
  for (const c of Object.values(m.cast)) c.root.visible = c.kind === p.char;
  const c = m.cast[p.char];
  let y = 0;
  if (p.sea > 0) y = -1.6 * Math.min(1, (tune.seaRespawn - p.sea) * 4) + (p.sea < 0.25 ? (0.25 - p.sea) * 6 : 0);
  const flown = !p.alive && p.out === 'flown';
  if (p.alive) y += p.lift * 1.6;
  if (flown) { y = 1.6 + (st.phaseT - p.outAt) * 3.5; m.g.visible = y < 18; }
  const winning = st.phase === 'win' && st.winner === p.i;
  if (winning) y += Math.abs(Math.sin(t * 9)) * 0.7;
  m.g.position.set(p.x, y, p.z);
  m.g.rotation.y = Math.atan2(p.fx, p.fz);
  const sp = Math.hypot(p.vx, p.vz) / tune.moveSpeed;
  const upright = p.alive || flown;
  m.body.rotation.z = upright ? Math.sin(t * 15 + p.i) * 0.09 * Math.min(1, sp) + (p.stun > 0 ? Math.sin(t * 40) * 0.2 : 0) : Math.PI / 2;
  m.body.rotation.x = p.dash > 0 ? 0.35 : 0;
  const q = p.squash; m.body.scale.set(1 + q * 0.6, 1 - q, 1 + q * 0.6);
  m.body.position.y = upright ? 0 : 0.4;
  { // wilting in the heat: squat and spread as freshness goes; the gelato melts down further
    const f = upright ? freshness(p, st) : 0.6, melt = p.char === 'gelato' ? 1.6 : 1;
    c.root.scale.set(1 + (1 - f) * 0.18 * melt, 1 - (1 - f) * 0.28 * melt, 1 + (1 - f) * 0.18 * melt);
  }
  const hot = p.alive && !p.inShade && st.phase === 'fight' && st.mode === 'ombra';
  c.skin.emissive.setHex(hot ? 0x3a1200 : 0x000000);
  m.ring.visible = p.alive && p.sea <= 0;
  m.ringM.opacity = p.cool > 0 ? 0.3 : 0.9;
  m.puddle.visible = !p.alive && !flown && (p.char === 'gelato' || p.out === 'popped');
  m.shadow.visible = p.alive && p.sea <= 0;
  m.shadow.position.set(p.x, 0.028, p.z);
  m.shadow.scale.setScalar(1 - p.lift * 0.5);
}

/** Copies the state onto the meshes and draws the 3D frame. */
export function render3d(st: State): void {
  const t = st.t;
  sunLight.position.set(Math.sin(st.sunAng) * 18, 22, -6);
  for (const w of waves) { // the wave strokes drift and breathe
    const u = w.userData as { a: number; r: number; k: number }, a = u.a + Math.sin(t * 0.3 + u.k) * 0.03, r = u.r + Math.sin(t * 1.2 + u.k) * 0.25;
    w.position.set(Math.cos(a) * r, SEA_Y + 0.03, Math.sin(a) * r); w.scale.set(1 + Math.sin(t * 1.6 + u.k) * 0.15, 1, 1);
  }
  st.shades.forEach((s, k) => {
    if (s.kind === 'cloud') {
      const v = cloudViews[k]; v.decal.visible = Math.hypot(s.cx, s.cz) < tune.arenaRadius + s.rx * 0.4; v.body.visible = true;
      v.decal.position.set(s.cx, 0.02, s.cz); v.decal.scale.set(s.rx, s.rz, 1);
      v.body.position.set(s.cx + 1.2 - Math.sin(st.sunAng) * 2, 7.2, s.cz - 4.2); v.body.scale.set(s.rx / 1.9, s.rx / 2.4, s.rz / 1.7);
    } else {
      umb.visible = umbDecal.visible = true;
      umb.position.set(s.x, s.hop >= 0 ? Math.sin(Math.min(1, s.hop) * Math.PI) * 0.6 : 0, s.z); umb.rotation.z = s.tilt;
      umbDecal.position.set(s.cx, 0.021, s.cz); umbDecal.scale.set(s.rx, s.rz, 1);
    }
  });
  if (!st.shades.length) { cloudViews.forEach(v => { v.decal.visible = v.body.visible = false; }); umb.visible = umbDecal.visible = false; }
  dripPool.forEach((m, k) => {
    const d = st.drips[k];
    if (!d) { m.visible = false; return; }
    m.visible = true; m.material = dripMats[d.c]; m.position.set(d.x, 0.015 + k * 0.00002, d.z);
    const s = d.r * Math.max(0.25, 1 - d.t / 14); m.scale.set(s, s * 0.8, 1);
  });
  st.players.forEach((p, i) => syncSeat(models[i], p, st, t));
  for (let i = st.players.length; i < 4; i++) { models[i].g.visible = false; models[i].shadow.visible = false; }
  models.forEach(m => {
    if (!m.splash.visible) return;
    m.splashT += 1 / 60; const s = 1 + m.splashT * 4; m.splash.scale.set(s, s, 1);
    m.splash.material.opacity = Math.max(0, 0.8 - m.splashT * 1.2); if (m.splashT > 0.7) m.splash.visible = false;
  });
  syncBalloon(st);
  updateFx(st);
  renderer.render(scene3, camera);
}
