// The Gorgo's studio: the painted backdrop (Gemini, assets/studio.webp) with the characters in 3D
// standing on its round stage, as on the Lungomare. The camera looks down at the stage without
// perspective, tilted so a circle on the ground shows as the painted stage's flat ellipse; the
// characters' feet on the line-up row land where the picture's stage is. Only the backdrop, the
// characters and their lights are on the studio's layer.
// (A version built entirely in 3D is in the git history: commit d045ab3.)
import * as THREE from 'three';
import studioUrl from './models/studio';

/** The layer only the studio camera sees. */
export const STUDIO = 2;

/** The backdrop: its size in pixels, the pixel where the line-up's feet stand (on the stage, a
 *  little behind its middle), world units per pixel, and the camera's tilt: the painted stage is
 *  about 0.23 times as tall as it is wide, so the camera looks down by asin(0.23). */
export const BG = { w: 1344, h: 756, feetCol: 672, feetRow: 572, px: 0.015, tilt: Math.asin(0.23) } as const;
/** Where the marquee sign's face is in the picture, in pixels, and how wide. */
/** The tops of the six golden pedestals on the back counter, in backdrop pixels: where the worlds'
 *  globes stand (src/game/mondi.ts), and how wide a top is. */
export const PEDESTALS_PX = { cols: [270, 430, 590, 752, 912, 1070], row: 384, w: 100 };
export const SIGN_PX = { col: 672, row: 150, w: 330 } as const;
/** The world point the line-up stands on: the camera is centred on it. */
export const TARGET = new THREE.Vector3(0, 0, 1.2);

const dir = new THREE.Vector3(0, -Math.sin(BG.tilt), -Math.cos(BG.tilt)); // the way the camera looks
const up = new THREE.Vector3(0, Math.cos(BG.tilt), -Math.sin(BG.tilt)); // the screen's up, in the world
/** How far the picture's middle is above the feet, in world units. */
const midV = (BG.feetRow - BG.h / 2) * BG.px;

/** The camera's half view in world units (set to cover the screen), shared with pixelToScreen. */
const view = { halfW: 1, halfH: 1 };

/** Builds the backdrop and the lights for the characters, on the STUDIO layer. */
export function buildStudio(): THREE.Group {
  const g = new THREE.Group();
  const tex = new THREE.TextureLoader().load(studioUrl); // a data: URL, loaded as a plain image
  tex.colorSpace = THREE.SRGBColorSpace;
  const back = new THREE.Mesh(new THREE.PlaneGeometry(BG.w * BG.px, BG.h * BG.px), new THREE.MeshBasicMaterial({ map: tex, fog: false, depthWrite: false }));
  back.position.copy(TARGET).addScaledVector(up, midV).addScaledVector(dir, 16);
  back.rotation.x = -BG.tilt; back.renderOrder = -10; g.add(back);
  // the picture's light: warm stage lights from above and in front, a pink rim from behind,
  // and the purple of the room in the shadows
  g.add(new THREE.HemisphereLight(0xffe9cf, 0x6b3a8f, 1.5));
  const key = new THREE.DirectionalLight(0xffe3b8, 2.2); key.position.set(2, 14, 12); g.add(key);
  const rim = new THREE.DirectionalLight(0xff8fd8, 1.6); rim.position.set(-4, 6, -12); g.add(rim);
  g.traverse(o => o.layers.set(STUDIO));
  return g;
}

/** The studio camera: no perspective, tilted down at the stage. */
export function makeStudioCamera(): THREE.OrthographicCamera {
  const c = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 80);
  c.position.copy(TARGET).addScaledVector(dir, -30); c.up.set(0, 1, 0); c.lookAt(TARGET);
  c.layers.set(STUDIO);
  return c;
}
/** Sizes the studio camera to cover a screen of this aspect with the picture, centred on it. */
export function sizeStudioCamera(c: THREE.OrthographicCamera, aspect: number): void {
  const iw = BG.w * BG.px / 2, ih = BG.h * BG.px / 2;
  if (aspect > iw / ih) { view.halfW = iw; view.halfH = iw / aspect; } else { view.halfH = ih; view.halfW = ih * aspect; }
  Object.assign(c, { left: -view.halfW, right: view.halfW, top: midV + view.halfH, bottom: midV - view.halfH });
  c.updateProjectionMatrix();
}
/** A picture pixel on a screen W×H: for the logo on the sign. */
export function pixelToScreen(col: number, row: number, W: number, H: number): [number, number] {
  const X = (col - BG.feetCol) * BG.px, V = (BG.feetRow - row) * BG.px;
  return [(X + view.halfW) / (2 * view.halfW) * W, (midV + view.halfH - V) / (2 * view.halfH) * H];
}
/** Screen pixels per picture pixel on a screen H tall. */
export const pixelScale = (H: number): number => H / (2 * view.halfH) * BG.px;
