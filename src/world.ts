// The 3D beach (three.js): island, sea, shade decals, clouds, the umbrella, the gelati and their
// drips. syncWorld copies the game state onto the meshes each frame.
import * as THREE from 'three';
import { tune } from './config';
import { params } from './hook';
import { H, W, world } from './screen';
import { PCOL, PDARK, TCOL } from './game/palette';
import { BACKDROP, PX } from './game/hub';
import lungomareUrl from './models/lungomare';
import davantiUrl from './models/lungomare-davanti';
import sentieroUrl from './models/sentiero';
import { buildCast, type Act, type CharView } from './cast';
import { STUDIO, buildStudio, makeStudioCamera, sizeStudioCamera } from './studio';
import { MAX_DRIPS, settings } from './game/sim';
import { buildCrowd, crowdLight, syncCrowd } from './crowd3d';
import { buildForest } from './world-foresta';
import tribuneUrl from './models/tribune';
import type { CharKind, FxName, Player, State, WorldId } from './game/types';

const CHEAP = params.get('render') === 'cheap'; // a headless shot or check: 3D draws cheap
// The look follows the key art: a toy island of warm yellow sand with a thick rounded edge,
// saturated turquoise sea with a pale shallow halo, little white wave strokes, a puffy cloud,
// a red and white umbrella, plump starfish and shells.
const SEA = 0x24b6ac, SAND = 0xf9c65a, SEA_Y = -0.65; // the water sits well below the sand: a thick toy rim shows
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
  sizeStudioCamera(studioCam, aspect);
}

const scene3 = new THREE.Scene();
const studioCam = makeStudioCamera();
scene3.fog = new THREE.Fog(SEA, 34, 70);
const camera = new THREE.PerspectiveCamera(40, W / H, 0.1, 200);
const CAM = new THREE.Vector3(0, 15.2, 15.4);
camera.position.copy(CAM); camera.lookAt(0, 0, -0.2);
/** A close camera for the showcase scene (a check and a look at the cast; players never see it). */
export function closeCamera(): void { CAM.set(0, 2.6, 6.4); camera.position.copy(CAM); camera.lookAt(0, 0.95, 0); }
const hemi = new THREE.HemisphereLight(0xfff6e6, 0xf6d49a, 1.35); scene3.add(hemi); // warm bounce from the sand: a cyan one muddied the warm colours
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

// The sea is Gemini's painting of it (assets/tribune.webp: the water, its pale halo, the floating
// stands of the audience), laid on the water's plane as the match camera sees it: each point of
// the plane shows the pixel the painting has there. The painting is 21:9, so it fills a phone's
// long screen too; PAINT places it on a 16:9 screen (1344 × 756) so that its island sits just
// inside ours, hidden. It stays in place under the camera's shake; past its edges it is mirrored.
/** The painting's size, and the 16:9 screen pixel (X, Y) its pixel (cx, cy) lands on, at scale s. */
export const PAINT = { w: 1493, h: 640, cx: 745, cy: 420, X: 674, Y: 488, s: 1.136 };
const paintCam = new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 200);
paintCam.position.copy(CAM); paintCam.lookAt(0, 0, -0.2); paintCam.updateMatrixWorld();
const paintVP = new THREE.Matrix4().multiplyMatrices(paintCam.projectionMatrix, paintCam.matrixWorldInverse);
const paintTex = new THREE.TextureLoader().load(tribuneUrl); // a data: URL, loaded as a plain image
paintTex.colorSpace = THREE.SRGBColorSpace;
const seaMat = new THREE.ShaderMaterial({
  uniforms: { map: { value: paintTex }, paintVP: { value: paintVP }, paint: { value: new THREE.Vector4(PAINT.cx - PAINT.X / PAINT.s, PAINT.cy - PAINT.Y / PAINT.s, PAINT.w, PAINT.h) }, scale: { value: PAINT.s }, light: { value: new THREE.Color(1, 1, 1) } },
  vertexShader: `uniform mat4 paintVP; varying vec4 vPaint;
    void main() { vec4 w = modelMatrix * vec4(position, 1.0); vPaint = paintVP * w; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: `uniform sampler2D map; uniform vec4 paint; uniform float scale; uniform vec3 light; varying vec4 vPaint;
    void main() {
      vec2 ndc = vPaint.xy / vPaint.w;
      vec2 scr = vec2((ndc.x * 0.5 + 0.5) * 1344.0, (0.5 - ndc.y * 0.5) * 756.0); // on a 16:9 screen
      vec2 px = paint.xy + scr / scale;                                          // in the painting
      vec2 uv = vec2(px.x / paint.z, 1.0 - px.y / paint.w);
      uv = abs(uv); uv = 1.0 - abs(1.0 - uv);                                     // mirrored past the edges
      gl_FragColor = vec4(texture2D(map, clamp(uv, 0.001, 0.999)).rgb * light, 1.0);
      #include <colorspace_fragment>
    }`,
});
const sea = new THREE.Mesh(new THREE.PlaneGeometry(220, 220), seaMat);
sea.rotation.x = -Math.PI / 2; sea.position.y = SEA_Y; scene3.add(sea);
/** A pixel of the painting as the world point it shows (on a plane just above the water, where the
 *  stands' benches are) and the world size of one of its pixels there: for the audience. */
function paintPixel(col: number, row: number): { at: THREE.Vector3; px: number } {
  const X = PAINT.X + (col - PAINT.cx) * PAINT.s, Y = PAINT.Y + (row - PAINT.cy) * PAINT.s; // on a 16:9 screen
  const ray = new THREE.Raycaster(); ray.setFromCamera(new THREE.Vector2(X / 1344 * 2 - 1, 1 - Y / 756 * 2), paintCam);
  const at = new THREE.Vector3(); ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -(SEA_Y + 0.4)), at);
  const ahead = at.clone().sub(paintCam.position).dot(paintCam.getWorldDirection(new THREE.Vector3()));
  return { at, px: 2 * ahead * Math.tan(THREE.MathUtils.degToRad(20)) / 756 * PAINT.s };
}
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
  shadow.visible = false; // the painted sea has its own halo, and no shadow
  const halo = new THREE.Mesh(new THREE.CircleGeometry(R + 3.2, 64), new THREE.MeshBasicMaterial({ color: 0x9df3ee, map: spotTex(0.72), transparent: true, opacity: 0.75, depthWrite: false }));
  halo.rotation.x = -Math.PI / 2; halo.position.y = SEA_Y + 0.015; scene3.add(halo);
  halo.visible = false;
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
const islandFrom = scene3.children.length; // everything from here to the shells is the island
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
/** The island and its shells, in one group. */
const islandSet = new THREE.Group();
for (const o of scene3.children.slice(islandFrom)) if (!waves.includes(o as THREE.Mesh)) islandSet.add(o);
scene3.add(islandSet);
buildCrowd(scene3, paintPixel); // the studio audience on the painted stands
/** The Foresta's arena, shown instead of the island in its games. */
const syncForest = buildForest({
  scene: scene3, std, spotTex, canvasTex, seaY: SEA_Y, lights: { hemi, sun: sunLight, fill }, island: islandSet, waves,
  dim: k => { (seaMat.uniforms.light.value as THREE.Color).setRGB(k * 0.8 + 0.2 * k * k, k * 0.85 + 0.15 * k, Math.min(1, k * 0.7 + 0.35)); crowdLight(k); },
});

// ---- The Lungomare: the hub, seen from the side. The painted backdrop (Gemini) stands on a plane
// facing a camera that looks down at the boardwalk without perspective, so the characters walking
// on the ground (src/game/hub.ts maps its rows) stand on the boardwalk in the picture. Only the
// backdrop, the characters and their effects are on layer 1, the one this camera sees.
const HUB = 1;
const hubCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 120);
hubCam.layers.set(HUB);
const hubDir = new THREE.Vector3(0, -Math.sin(BACKDROP.tilt), -Math.cos(BACKDROP.tilt)); // the way it looks
const backdropTex = new THREE.TextureLoader().load(lungomareUrl); // a data: URL, loaded as a plain image
backdropTex.colorSpace = THREE.SRGBColorSpace;
const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(BACKDROP.w * PX, BACKDROP.worldH), new THREE.MeshBasicMaterial({ map: backdropTex, fog: false, depthWrite: false }));
backdrop.rotation.x = -BACKDROP.tilt; // facing the camera
backdrop.position.copy(hubDir).multiplyScalar(14); backdrop.renderOrder = -10; backdrop.layers.set(HUB);
scene3.add(backdrop);
// The boardwalk's front railing (posts, ropes, life rings: tools/lungomare-davanti.py cuts it out of
// the same painting), drawn again over the characters, so they walk behind it and not across it.
const frontTex = new THREE.TextureLoader().load(davantiUrl);
frontTex.colorSpace = THREE.SRGBColorSpace;
const front = new THREE.Mesh(backdrop.geometry, new THREE.MeshBasicMaterial({ map: frontTex, fog: false, transparent: true, depthTest: false, depthWrite: false }));
front.rotation.x = -BACKDROP.tilt; front.position.copy(hubDir).multiplyScalar(-8); // nearer the camera: the same place on screen
front.renderOrder = 1000; front.layers.set(HUB);
scene3.add(front);
for (const l of scene3.children) if ((l as THREE.Light).isLight) l.layers.enable(HUB);
/** The hub camera's half view in world units, and where it is looking along the boardwalk. */
const hubView = { halfW: 1, halfH: 1, x: 0 };
function sizeHubCam(): void {
  const aspect = camera.aspect, fullW = BACKDROP.w * PX / 2;
  // fill the screen's height with the picture; a screen wider than the picture fills its width instead
  hubView.halfH = BACKDROP.worldH / 2; hubView.halfW = hubView.halfH * aspect;
  if (hubView.halfW > fullW) { hubView.halfW = fullW; hubView.halfH = fullW / aspect; }
  Object.assign(hubCam, { left: -hubView.halfW, right: hubView.halfW, top: hubView.halfH, bottom: -hubView.halfH });
  hubCam.updateProjectionMatrix();
}
/** Points the hub camera at x along the boardwalk, kept within the picture's ends. */
function aimHub(x: number): void {
  const lim = Math.max(0, BACKDROP.w * PX / 2 - hubView.halfW);
  hubView.x = Math.max(-lim, Math.min(lim, x));
  hubCam.position.set(hubView.x, 0, 0).addScaledVector(hubDir, -30); hubCam.lookAt(hubView.x, 0, 0) ;
  hubCam.updateMatrixWorld();
}
/** A backdrop pixel on the overlay, in logical pixels: for the names on the huts' plaques. */
export function backdropToScreen(col: number, row: number): [number, number] {
  const X = (col - BACKDROP.w / 2) * PX, V = (BACKDROP.h / 2 - row) * PX;
  return [(X - hubView.x + hubView.halfW) / (2 * hubView.halfW) * W, (hubView.halfH - V) / (2 * hubView.halfH) * H];
}
/** World units on screen per backdrop pixel, so the names on the plaques can be sized to them. */
export const backdropScale = (): number => H / (2 * hubView.halfH) * PX;
let hubOn = false;
// ---- The Gorgo's studio (src/studio.ts): its own set and camera, on its own layer, like the hub
const studioSet = buildStudio(); scene3.add(studioSet);
let studioOn = false;
/** How high the ground is under the characters (0 everywhere so far). */
const groundY = 0;
function syncStudio(st: State): void {
  studioOn = st.phase === 'studio';
  renderer.setClearColor(studioOn ? 0x24123a : SEA);
  if (!studioOn) return;
  for (const m of models) { m.g.traverse(o => o.layers.enable(STUDIO)); m.shadow.layers.enable(STUDIO); }
  for (const b of bits) b.m.layers.enable(STUDIO);
}
/** The camera the frame is drawn with. */
const activeCam = (): THREE.Camera => (studioOn ? studioCam : hubOn ? hubCam : camera);
/** Where the hub camera should look: the people's middle, eased (main.ts sets it each frame). */
export const hubFocus = { x: 0 };
/** Each world's path: the Isola's Lungomare, the Foresta's path through the wood (its railing
 *  in front only on the Lungomare). */
const sentieroTex = new THREE.TextureLoader().load(sentieroUrl);
sentieroTex.colorSpace = THREE.SRGBColorSpace;
const hubPaintings: Record<WorldId, THREE.Texture> = { isola: backdropTex, foresta: sentieroTex };
let hubWorld: WorldId = 'isola';
function syncHub(st: State): void {
  hubOn = st.phase === 'hub';
  if (!hubOn) return;
  if (settings.world !== hubWorld) {
    hubWorld = settings.world;
    (backdrop.material as THREE.MeshBasicMaterial).map = hubPaintings[hubWorld]; (backdrop.material as THREE.MeshBasicMaterial).needsUpdate = true;
    front.visible = hubWorld === 'isola';
  }
  sizeHubCam();
  aimHub(hubView.x + (hubFocus.x - hubView.x) * 0.08);
  // everything the characters are made of, and their effects, on the hub camera's layer too
  for (const m of models) { m.g.traverse(o => o.layers.enable(HUB)); m.shadow.layers.enable(HUB); }
  for (const b of bits) b.m.layers.enable(HUB);
}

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
  /** The jelly springs that make the whole model move like a soft toy. */
  jelly: Jelly;
}
/** The soft-toy motion, worked on the whole model so it suits any mesh (Hunyuan's included):
 *  the top lags behind on a spring (lx, lz, in the character's own frame), the body bobs and
 *  squashes in a hop each step, and breathes standing still. */
interface Jelly { dt: number; lx: number; lz: number; vlx: number; vlz: number; sq: number; vsq: number; phase: number; pvx: number; pvz: number; t: number; land: number }
const newJelly = (): Jelly => ({ dt: 0, lx: 0, lz: 0, vlx: 0, vlz: 0, sq: 0, vsq: 0, phase: 0, pvx: 0, pvz: 0, t: -1, land: 0 });
const shearM = new THREE.Matrix4(), partM = new THREE.Matrix4(), scaleM = new THREE.Matrix4(), eul = new THREE.Euler(), quat = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1);
/** Steps the springs to the state's time and returns [hop height, stretch]. */
function stepJelly(j: Jelly, p: Player, t: number, moving: boolean): [number, number] {
  let dt = j.t < 0 ? 0 : Math.min(0.05, Math.max(0, t - j.t)); j.t = t; j.dt = dt;
  // acceleration in the character's frame: +z is where it faces, +x its left
  const ax = dt > 0 ? (p.vx - j.pvx) / dt : 0, az = dt > 0 ? (p.vz - j.pvz) / dt : 0; j.pvx = p.vx; j.pvz = p.vz;
  const alx = ax * p.fz - az * p.fx, alz = ax * p.fx + az * p.fz;
  const sp = Math.hypot(p.vx, p.vz), run = Math.min(1, sp / tune.moveSpeed);
  const k = tune.jellyStiff, c = tune.jellyDamp, L = tune.jellyLean;
  // the top is thrown against the acceleration, and leans a touch into a run
  const tx = Math.max(-0.35, Math.min(0.35, -alx * L)), tz = Math.max(-0.35, Math.min(0.35, -alz * L + run * 0.06));
  const wasUp = Math.abs(Math.sin(j.phase)) > 0.2;
  while (dt > 0) {
    const h = Math.min(dt, 1 / 120); dt -= h;
    j.vlx += (k * (tx - j.lx) - c * j.vlx) * h; j.vlz += (k * (tz - j.lz) - c * j.vlz) * h;
    j.lx += j.vlx * h; j.lz += j.vlz * h;
    j.vsq += (-k * 1.4 * j.sq - c * 0.8 * j.vsq) * h; j.sq += j.vsq * h;
    if (moving && run > 0.15) j.phase += h * tune.hopRate * Math.PI * (0.6 + 0.4 * run);
    else j.phase = Math.abs(Math.sin(j.phase)) < 0.05 ? 0 : j.phase + h * tune.hopRate * Math.PI; // finish the hop on the ground
  }
  const up = Math.abs(Math.sin(j.phase));
  if (wasUp && up <= 0.2 && run > 0.15) j.vsq -= 1.2 * tune.hopHeight * 10; // a squash as it lands
  const breathe = moving && run > 0.15 ? 0 : Math.sin(t * 2.6 + p.i) * 0.018;
  return [up * tune.hopHeight * run, 1 + j.sq + breathe + up * 0.05 * run];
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
  body.matrixAutoUpdate = false;
  return { g, body, cast, ring, ringM, puddle, splash, splashT: 0, shadow, jelly: newJelly() };
}
const models = [0, 1, 2, 3].map(makeSeat);

/** How fresh a character still is, 0..1: in Ombra contesa they wilt as they melt or cook. */
function freshness(p: Player, st: State): number { return st.mode === 'ombra' && p.hpMax > 0 ? Math.max(0, Math.min(1, p.hp / p.hpMax)) : 1; }
/** The top of a character's head above the sand (lift not included). */
export function charTop(p: Player, st: State): number {
  return models[p.i].cast[p.char].height * (0.72 + 0.28 * freshness(p, st)) * (st.phase === 'hub' ? tune.hubCharScale : 1);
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

// ---- Castelli di sabbia: castles in tiers with a flag in the seat's colour, toy buckets ----
const CASTLE_SAND = 0xe9ad48, CASTLE_DARK = 0xd49536;
const sandMat = std(CASTLE_SAND, 0.95), sandDark = std(CASTLE_DARK, 0.95);
const TIERS = 6, PER_TIER = 6;
interface CastleView { g: THREE.Group; tiers: THREE.Mesh[]; towers: THREE.Group[]; flag: THREE.Group; mound: THREE.Mesh }
function makeCastle(i: number): CastleView {
  const g = new THREE.Group(); scene3.add(g); g.visible = false;
  const mound = new THREE.Mesh(new THREE.SphereGeometry(0.95, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2), sandDark); mound.scale.y = 0.25; g.add(mound);
  const tiers: THREE.Mesh[] = [];
  for (let k = 0; k < TIERS; k++) {
    const r = 0.85 - k * 0.13;
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.94, r, 0.3, 24), k % 2 ? sandDark : sandMat);
    m.position.y = 0.15 + k * 0.3; g.add(m); tiers.push(m);
    // crenellations round each tier's top
    for (let n = 0; n < 8; n++) {
      const a = n / 8 * Math.PI * 2, b = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 0.12), sandMat);
      b.position.set(Math.cos(a) * r * 0.86, 0.2, Math.sin(a) * r * 0.86); m.add(b);
    }
  }
  const towers: THREE.Group[] = [];
  for (let n = 0; n < 4; n++) { // corner towers that pop up as it grows
    const a = Math.PI / 4 + n * Math.PI / 2, t = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, 0.7, 12), sandMat); body.position.y = 0.35; t.add(body);
    const top = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.32, 12), std(TCOL[i], 0.6)); top.position.y = 0.86; t.add(top);
    t.position.set(Math.cos(a) * 0.82, 0, Math.sin(a) * 0.82); g.add(t); towers.push(t);
  }
  const flag = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.8, 6), std(0xf8f4ec, 0.5)); pole.position.y = 0.4; flag.add(pole);
  const cloth = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.26), new THREE.MeshLambertMaterial({ color: TCOL[i], side: THREE.DoubleSide })); cloth.position.set(0.22, 0.66, 0); flag.add(cloth);
  g.add(flag);
  return { g, tiers, towers, flag, mound };
}
const castleViews = [0, 1].map(t => makeCastle(t));
let lastTeams: number[] = [];
const teamOf = (p: Player): number => lastTeams[p.i] ?? 0;
/** A toy beach bucket: a tapered pail, sand heaped in it, a handle. */
function makeBucket(color: number): THREE.Group {
  const g = new THREE.Group();
  const pail = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.19, 0.36, 16, 1, true), std(color, 0.5, { side: THREE.DoubleSide })); pail.position.y = 0.18; g.add(pail);
  const base = new THREE.Mesh(new THREE.CircleGeometry(0.19, 16), std(color, 0.5)); base.rotation.x = -Math.PI / 2; base.position.y = 0.01; g.add(base);
  const sand = new THREE.Mesh(new THREE.SphereGeometry(0.25, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2), sandMat); sand.scale.y = 0.45; sand.position.y = 0.32; g.add(sand);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.018, 6, 20, Math.PI), std(0xfff8ea, 0.5)); handle.position.y = 0.34; g.add(handle);
  scene3.add(g); g.visible = false; return g;
}
const BUCKET_COLS = [0xff5b8a, 0x5ad1ff, 0x7bd66b, 0xffd23f, 0xb07bff];
const loosePool: THREE.Group[] = Array.from({ length: 16 }, (_, k) => makeBucket(BUCKET_COLS[k % BUCKET_COLS.length]));
const carryViews = [0, 1, 2, 3].map(i => makeBucket(PCOL[i]));
const flyPool: THREE.Group[] = Array.from({ length: 8 }, (_, k) => makeBucket(BUCKET_COLS[(k + 2) % BUCKET_COLS.length]));
function syncCastles(st: State): void {
  lastTeams = st.teams;
  const on = st.mode === 'castelli' && st.castles.length > 0, t = st.t;
  castleViews.forEach((v, i) => {
    const c = st.castles[i]; v.g.visible = on && !!c;
    if (!on || !c) return;
    v.g.position.set(c.x, 0, c.z);
    const full = Math.min(c.lvl, TIERS * PER_TIER);
    let top = 0.05;
    v.tiers.forEach((m, k) => {
      const f = Math.max(0, Math.min(1, (full - k * PER_TIER) / PER_TIER));
      m.visible = f > 0; m.scale.set(1, Math.max(0.01, f), 1);
      m.position.y = top + 0.15 * f; if (f > 0) top += 0.3 * f;
    });
    v.towers.forEach((tw, k) => { tw.visible = c.lvl > 3 + k * 4; tw.scale.setScalar(0.8 + Math.min(1, c.lvl / 30) * 0.7); });
    v.flag.position.y = top; v.flag.children[1].rotation.y = Math.sin(t * 4 + i) * 0.4;
    v.mound.scale.set(1, 0.25, 1);
  });
  loosePool.forEach((m, k) => {
    const b = on ? st.buckets[k] : undefined; m.visible = !!b;
    if (b) { m.position.set(b.x, Math.abs(Math.sin(t * 3 + k)) * 0.06, b.z); m.rotation.y = k * 1.3 + t * 0.4; }
  });
  st.players.forEach((p, i) => {
    const v = carryViews[i]; v.visible = on && p.carry > 0 && p.alive && p.sea <= 0;
    if (!v.visible) return;
    const m = models[i];
    v.position.set(p.x, m.g.position.y + charTop(p, st) + 0.05, p.z); v.rotation.y = m.g.rotation.y; v.rotation.z = Math.sin(t * 12 + i) * 0.08;
  });
  flyPool.forEach((m, k) => {
    const f = on ? st.throws[k] : undefined; m.visible = !!f;
    if (!f) return;
    const u = Math.min(1, f.t);
    m.position.set(f.x, 1.4 + Math.sin(u * Math.PI) * 2.2 - u * 1.3, f.z); m.rotation.set(u * 9, 0, u * 5);
  });
}

// ---- Onde: glossy toy waves after the Gemini references (design/riferimento-onde-*.jpeg): a
// curl of turquoise jelly, darker at the foot and pale at the crest, a rim of puffy foam
// blobs, drops flying off the lip, a line of foam at the foot. A high wave's strip is marked
// on the sand ahead of it.
/** Every point of a wave sits on what is under it: sea level out at sea, the sand on the island,
 *  and up the island's rounded rim in between, so a wave climbs the shore a stretch at a time. */
const waveTime = { value: 0 };
function hugGround(m: THREE.Material): void {
  m.onBeforeCompile = sh => {
    sh.uniforms.uRim = { value: tune.arenaRadius }; sh.uniforms.uLift = { value: -SEA_Y }; sh.uniforms.uTime = waveTime;
    sh.vertexShader = 'uniform float uRim;\nuniform float uLift;\nuniform float uTime;\n' + sh.vertexShader.replace('#include <project_vertex>', `
      vec4 lp = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        lp = instanceMatrix * lp;
      #endif
      vec4 wp = modelMatrix * lp;
      // jelly: the higher a point, the more it sways; ripples run along the crest. The phase comes
      // from where the point is in the world, so the foam on the crest moves with the water under it
      float up = max(0.0, wp.y - ${SEA_Y.toFixed(2)});
      float ph = wp.x * 0.9 + wp.z * 0.7 + uTime * 3.2;
      wp.y += up * 0.11 * sin(ph);
      wp.xz += up * 0.07 * vec2(sin(ph * 1.3 + 1.7), cos(ph * 1.1 + uTime * 1.5));
      wp.y += uLift * smoothstep(uRim + 0.9, uRim - 0.5, length(wp.xz));
      vec4 mvPosition = viewMatrix * wp;
      gl_Position = projectionMatrix * mvPosition;`);
  };
}
/** The wave's side profile, one unit high, travelling to +x: a sloping back, a crest that curls
 *  forward over a hollow, and a foot that spreads ahead like a puddle. */
function waveProfile(): THREE.Shape {
  const sh = new THREE.Shape();
  sh.moveTo(-1.25, 0);
  sh.bezierCurveTo(-0.95, 0.02, -0.75, 0.45, -0.45, 0.82);   // the back, rising
  sh.bezierCurveTo(-0.25, 1.04, 0.2, 1.08, 0.42, 0.9);       // over the crest
  sh.bezierCurveTo(0.55, 0.8, 0.52, 0.62, 0.38, 0.6);        // the lip curling down
  sh.bezierCurveTo(0.22, 0.6, 0.12, 0.5, 0.12, 0.36);        // into the hollow
  sh.bezierCurveTo(0.12, 0.2, 0.3, 0.1, 0.62, 0.05);         // down the face
  sh.bezierCurveTo(0.8, 0.03, 0.85, 0, 0.7, 0);              // the foot's rounded front
  sh.lineTo(-1.25, 0);
  return sh;
}
/** The curl drawn along the wave's width (z, one unit), coloured from the deep foot to the pale crest. */
function waveGeometry(): THREE.BufferGeometry {
  const g = new THREE.ExtrudeGeometry(waveProfile(), { depth: 1, steps: 64, curveSegments: 14, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.05, bevelSegments: 3 });
  g.translate(0, 0, -0.5);
  const pos = g.attributes.position, col = new Float32Array(pos.count * 3);
  const deep = new THREE.Color(0x169fc0), pale = new THREE.Color(0x8ff0e6), c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i), x = pos.getX(i);
    // ripples down the face: a few soft vertical bands, like the reference's grooves
    const band = 0.06 * Math.sin(x * 14);
    c.copy(deep).lerp(pale, Math.min(1, Math.max(0, y * 0.95 + band)));
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  // the two ends round off and sink, like the reference's, instead of a cut-off block
  for (let i = 0; i < pos.count; i++) {
    const e = Math.abs(pos.getZ(i)), k = 0.15 + 0.85 * Math.sqrt(Math.max(0, Math.min(1, (0.5 - e) / 0.12)));
    pos.setX(i, pos.getX(i) * (0.6 + 0.4 * k)); pos.setY(i, pos.getY(i) * k);
  }
  g.computeVertexNormals();
  return g;
}
const waveGeo = waveGeometry();
const waveWater = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.18, metalness: 0, transparent: true, opacity: 0.95 });
const foamMat = std(0xffffff, 0.3, { emissive: 0x6a7a80 }); // a glow of its own keeps it white under the warm sand light
hugGround(waveWater); hugGround(foamMat);
const blobGeo = new THREE.SphereGeometry(1, 12, 9), dropGeo2 = new THREE.SphereGeometry(1, 10, 8);
const warnMat = new THREE.MeshBasicMaterial({ color: 0x3a8cff, transparent: true, opacity: 0.3, depthWrite: false });
const BLOBS = 110, DROPS = 10;
interface WaveView { g: THREE.Group; body: THREE.Mesh; rim: THREE.Mesh; blobs: THREE.InstancedMesh; drops: THREE.InstancedMesh; foot: THREE.Mesh; warn: THREE.Mesh }
function makeWave(): WaveView {
  const g = new THREE.Group(); g.visible = false; scene3.add(g);
  const body = new THREE.Mesh(waveGeo, waveWater); body.frustumCulled = false; g.add(body);
  const blobs = new THREE.InstancedMesh(blobGeo, foamMat, BLOBS); blobs.frustumCulled = false; g.add(blobs);
  const drops = new THREE.InstancedMesh(dropGeo2, foamMat, DROPS); drops.frustumCulled = false; g.add(drops);
  const foot = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 8, 64), foamMat); foot.rotation.x = Math.PI / 2; foot.frustumCulled = false; g.add(foot);
  // the crest's rolled foam: a fat tube that thins to nothing at the two ends
  const rimGeo = new THREE.CylinderGeometry(1, 1, 1, 14, 64); rimGeo.rotateX(Math.PI / 2);
  { const p = rimGeo.attributes.position; for (let i = 0; i < p.count; i++) { const e = Math.abs(p.getZ(i)), k = Math.sqrt(Math.max(0, Math.min(1, (0.5 - e) / 0.1))); p.setX(i, p.getX(i) * k); p.setY(i, p.getY(i) * k); } rimGeo.computeVertexNormals(); }
  const rim = new THREE.Mesh(rimGeo, foamMat); rim.frustumCulled = false; g.add(rim);
  const warn = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), warnMat); warn.rotation.x = -Math.PI / 2; warn.renderOrder = 1; scene3.add(warn); warn.visible = false;
  return { g, body, rim, blobs, drops, foot, warn };
}
const waveViews = Array.from({ length: 6 }, makeWave);
const bm = new THREE.Matrix4(), bq = new THREE.Quaternion(), bp = new THREE.Vector3(), bs = new THREE.Vector3();
/** A steady pseudo-random 0..1 for blob k: the foam keeps its lumps from frame to frame. */
const lump = (k: number): number => { const v = Math.sin(k * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
function syncWaves(st: State): void {
  const R = tune.arenaRadius, on = st.mode === 'onde', t = st.t;
  waveTime.value = t;
  waveViews.forEach((v, k) => {
    const w = on ? st.waves[k] : undefined;
    v.g.visible = !!w; v.warn.visible = !!w && w.kind === 'high' && w.s < R;
    if (!w) return;
    const c = Math.cos(w.ang), s = Math.sin(w.ang), high = w.kind === 'high';
    const len = high ? w.half * 2 : R * 2 + 6, h = high ? 1.7 : 0.8, wx = high ? 1.15 : 1.1;
    // across the path, centred on the strip; the curl's lip sits on the wave's front
    v.g.position.set(c * w.s - s * w.off, SEA_Y, s * w.s + c * w.off); v.g.rotation.y = -w.ang; // the shader lifts each point onto the sand under it
    v.body.scale.set(h * wx, h, len); v.body.position.set(-0.45 * h * wx, 0, 0);
    v.rim.scale.set(0.17 * h, 0.14 * h, len * 0.97); v.rim.position.set(-0.08 * h * wx, 1.02 * h, 0);
    // big puffy lumps on the rolled foam, spaced out, a little wobble; smaller near the ends
    const n = Math.min(BLOBS, Math.ceil(len / (0.5 * h)));
    for (let i = 0; i < n; i++) {
      const z = (i + 0.5) / n - 0.5, end = Math.sqrt(Math.max(0, Math.min(1, (0.5 - Math.abs(z)) / 0.1)));
      const r = (0.13 + 0.09 * lump(i)) * h * end;
      const x = (-0.12 + 0.2 * lump(i + 7)) * h * wx, y = (1.0 + 0.06 * lump(i + 3)) * h * (0.4 + 0.6 * end) + Math.sin(t * 4 + i) * 0.015 * h;
      bm.compose(bp.set(x, y, z * len * 0.95), bq.identity(), bs.set(r * 1.15, r, r * 1.1)); v.blobs.setMatrixAt(i, bm);
    }
    v.blobs.count = n; v.blobs.instanceMatrix.needsUpdate = true;
    // drops thrown off the lip, falling ahead and coming round again
    const nd = high ? DROPS : 4;
    for (let i = 0; i < nd; i++) {
      const ph = (t * 1.6 + lump(i + 50)) % 1, z = (lump(i + 80) - 0.5) * len * 0.8, r = (0.05 + 0.03 * lump(i + 20)) * h;
      bm.compose(bp.set((0.1 + ph * 0.5) * h * wx, (0.95 + ph * 0.25 - ph * ph * 0.9) * h, z), bq.identity(), bs.set(r, r * 1.3, r)); v.drops.setMatrixAt(i, bm);
    }
    v.drops.count = nd; v.drops.instanceMatrix.needsUpdate = true;
    v.foot.scale.set(0.05 * h, len * 0.92, 0.05 * h); v.foot.position.set(0.15 * h * wx, 0.05 * h, 0);
    if (v.warn.visible) { // the strip it will sweep, from its front to the far shore, pulsing
      const from = Math.max(w.s, -R), to = R + 1, mid = (from + to) / 2;
      v.warn.position.set(c * mid - s * w.off, 0.03, s * mid + c * w.off);
      v.warn.rotation.set(-Math.PI / 2, 0, -w.ang); // the plane's x runs along the path
      v.warn.scale.set(to - from, w.half * 2, 1);
      warnMat.opacity = 0.18 + 0.12 * Math.abs(Math.sin(t * 6));
    }
  });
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
  } else if (name === 'pour' || name === 'dig') {
    const c = name === 'pour' && castleViews[teamOf(a)] ? castleViews[teamOf(a)].g.position : a, h = name === 'pour' ? 1.2 : 0.4;
    for (let i = 0; i < 12; i++) {
      const ang = Math.random() * Math.PI * 2, sp = 1 + Math.random() * 2;
      spawn(puffGeo, i % 2 ? CASTLE_SAND : 0xfbe3a3, c.x, h, c.z, Math.cos(ang) * sp, 2 + Math.random() * 3, Math.sin(ang) * sp, 0.5, 10, 0.6);
    }
  } else if (name === 'slam') { // a ring of sand thrown up all round the landing
    for (let i = 0; i < 18; i++) {
      const ang = i / 18 * Math.PI * 2, sp = 3.2 + Math.random();
      spawn(puffGeo, i % 2 ? 0xfbe3a3 : CASTLE_SAND, a.x + Math.cos(ang) * 0.4, 0.12, a.z + Math.sin(ang) * 0.4, Math.cos(ang) * sp, 1.2 + Math.random(), Math.sin(ang) * sp, 0.4, 8, 0.8);
    }
    shake = Math.max(shake, tune.shakeOnHit * 0.5);
  } else if (name === 'drop') {
    burst(a.x, 1.2, a.z, 8, [CASTLE_SAND, 0xfbe3a3], 2.5);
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
  if (st.phase === 'fight' && st.mode !== 'castelli' && !(st.hitstop && st.hitstop > 0)) for (const p of st.players) {
    if (!p.alive || p.inShade || p.sea > 0 || Math.random() > 0.07) continue;
    const top = charTop(p, st) - 0.1, a = Math.random() * Math.PI * 2;
    spawn(dropGeo, 0xc9f0ff, p.x + Math.cos(a) * 0.3, top, p.z + Math.sin(a) * 0.3, Math.cos(a) * 1.2, 2.2, Math.sin(a) * 1.2, 0.5, 9);
  }
  camera.position.set(CAM.x + (Math.random() - 0.5) * shake, CAM.y + (Math.random() - 0.5) * shake, CAM.z + (Math.random() - 0.5) * shake * 0.5);
  shake *= 0.86; if (shake < 0.01) shake = 0;
}

const v3 = new THREE.Vector3();
/** A world point on the overlay, in logical pixels. */
export function toScreen(x: number, y: number, z: number): [number, number] { v3.set(x, y + groundY, z).project(activeCam()); return [(v3.x + 1) / 2 * W, (1 - v3.y) / 2 * H]; }

function syncSeat(m: SeatView, p: Player, st: State, t: number): void {
  m.g.visible = !p.inside && (st.phase !== 'hub' || !!p.ctrl); // gone into a hut on the Lungomare; bots are not on it
  for (const c of Object.values(m.cast)) c.root.visible = c.kind === p.char;
  const c = m.cast[p.char];
  let y = 0;
  if (p.sea > 0) y = -1.6 * Math.min(1, (tune.seaRespawn - p.sea) * 4) + (p.sea < 0.25 ? (0.25 - p.sea) * 6 : 0);
  const flown = !p.alive && p.out === 'flown';
  if (p.alive) y += p.lift * 1.6 + p.air;
  if (flown) { y = 1.6 + (st.phaseT - p.outAt) * 3.5; m.g.visible = y < 18; }
  const winning = st.phase === 'win' && (st.winners.includes(p.i) || st.winner === p.i);
  if (winning) y += Math.abs(Math.sin(t * 9)) * 0.7;
  m.g.position.set(p.x, y + groundY, p.z);
  m.g.scale.setScalar(st.phase === 'hub' ? tune.hubCharScale : 1); // a touch bigger next to the huts' doors
  m.g.rotation.y = Math.atan2(p.fx, p.fz);
  const sp = Math.hypot(p.vx, p.vz) / tune.moveSpeed;
  const upright = p.alive || flown;
  const moving = p.alive && p.sea <= 0 && p.stun <= 0 && p.dash <= 0 && p.dig <= 0 && st.phase !== 'intro';
  const [hop, stretch] = upright ? stepJelly(m.jelly, p, t, moving) : [0, 1];
  // a gentle waddle, the lean of a shove, the knock of a hit; then the jelly shear and squash
  eul.set(p.dash > 0 ? 0.35 : 0, 0, upright ? Math.sin(t * 15 + p.i) * 0.05 * Math.min(1, sp) + (p.stun > 0 ? Math.sin(t * 40) * 0.2 : 0) : Math.PI / 2);
  const q = p.squash, sy = (1 - q) * stretch, sxz = (1 + q * 0.6) / Math.sqrt(Math.max(0.5, stretch)); // keep the volume
  partM.compose(v3.set(0, (upright ? 0 : 0.4) + hop, 0), quat.setFromEuler(eul), one);
  const j = m.jelly, h = c.height || 1;
  shearM.set(1, upright ? j.lx / h : 0, 0, 0, 0, 1, 0, 0, 0, upright ? j.lz / h : 0, 1, 0, 0, 0, 0, 1); // x and z move with height
  m.body.matrix.copy(partM).multiply(shearM).multiply(scaleM.makeScale(sxz, sy, sxz));
  m.body.matrixWorldNeedsUpdate = true;
  if (c.rig) { // arms, legs, claws and tentacles follow what the character is doing
    const act: Act = !upright ? 'down' : winning ? 'win' : p.air > 0 ? 'jump' : p.stun > 0 || p.swept > 0 ? 'stun' : p.dash > 0 ? 'shove' : p.dig > 0 ? 'dig' : p.carry > 0 ? 'carry' : 'walk';
    c.rig({ t, dt: m.jelly.dt || 1 / 60, phase: m.jelly.phase, run: moving ? Math.min(1, sp) : 0, act });
  }
  { // wilting in the heat: squat and spread as freshness goes; the gelato melts down further
    const f = upright ? freshness(p, st) : 0.6, melt = p.char === 'gelato' ? 1.6 : 1;
    c.root.scale.set(1 + (1 - f) * 0.18 * melt, 1 - (1 - f) * 0.28 * melt, 1 + (1 - f) * 0.18 * melt);
  }
  const hot = p.alive && !p.inShade && st.phase === 'fight' && st.mode === 'ombra';
  c.skin.emissive.setHex(hot ? 0x3a1200 : 0x000000);
  m.ring.visible = p.alive && p.sea <= 0;
  m.ringM.color.setHex(st.mode === 'castelli' && st.teams.length ? TCOL[st.teams[p.i]] : PCOL[p.i]);
  m.ringM.opacity = p.cool > 0 ? 0.3 : 0.9;
  m.puddle.visible = !p.alive && !flown && (p.char === 'gelato' || p.out === 'popped');
  m.shadow.visible = p.alive && p.sea <= 0 && !p.inside && (st.phase !== 'hub' || !!p.ctrl);
  m.shadow.position.set(p.x, 0.028 + groundY, p.z);
  m.shadow.scale.setScalar(Math.max(0.4, 1 - p.lift * 0.5 - p.air * 0.35));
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
  syncCastles(st);
  syncWaves(st);
  syncCrowd(st.t);
  syncForest(st);
  syncHub(st);
  syncStudio(st);
  updateFx(st);
  renderer.render(scene3, activeCam());
}
