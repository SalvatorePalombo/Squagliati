// The studio audience: inhabitants of every world (cut out of a Gemini picture, assets/pubblico/)
// sitting on the stands painted in the arena's backdrop (assets/tribune.webp). Each is a sprite
// standing at the spot of the painting it sits on, so it reacts in place: it jumps, rocks with
// laughter, stretches at an "ooooh". src/game/crowd.ts decides when; cheer() starts a reaction and
// syncCrowd() moves them each frame.
import * as THREE from 'three';
import type { Reaction } from './game/crowd';
import atlasUrl from './models/pubblico';
import profiloUrl from './models/pubblico-profilo';

/** The two Gemini rows (tools/pubblico-ritaglia.py cuts them out): seen from the front, for the
 *  stands behind the island, which look at it and so towards us; and in profile facing right, for
 *  the stands at the sides (mirrored on the right). Each with where every one is in its atlas
 *  (x, y, w, h in pixels), in the order of the row: strawberry gelato, crab, penguin, octopus,
 *  duckling, coconut, mint gelato, hedgehog, owl, snowman. */
const SETS = [
  { url: atlasUrl, w: 1263, h: 181, cells: [[0, 4, 115, 177], [119, 79, 150, 102], [273, 57, 112, 124], [389, 61, 124, 120], [517, 51, 107, 130], [628, 60, 139, 121], [771, 35, 116, 146], [891, 51, 112, 130], [1007, 60, 134, 121], [1145, 56, 114, 125]] },
  { url: profiloUrl, w: 1058, h: 181, cells: [[0, 4, 91, 177], [95, 77, 116, 104], [215, 56, 85, 125], [304, 61, 135, 120], [443, 51, 101, 130], [548, 58, 101, 123], [653, 35, 90, 146], [747, 51, 116, 130], [867, 58, 90, 123], [961, 56, 93, 125]] },
];
/** Their pictures' common height: one drawn `h` pixels tall on a row is CELL_H tall in its cell. */
const CELL_H = 130;

/** The benches of the painted stands, in the painting's pixels (1493 × 640): a line from (x0, y0) to
 *  (x1, y1) where the spectators' feet go, how many sit on it, how tall they are drawn there, and
 *  which way they look: 0 at us (and the island), 1 to the right, -1 to the left. */
export const ROWS: [number, number, number, number, number, number, number?][] = [
  [235, 280, 180, 395, 3, 40, 1], [265, 285, 210, 405, 4, 42, 1], [295, 290, 240, 410, 4, 44, 1], // left, red awning
  [305, 180, 425, 130, 4, 35], [325, 200, 440, 150, 4, 37],                           // back left, bunting
  [525, 87, 645, 80, 4, 32], [527, 107, 650, 97, 4, 33],                              // back, blue awning
  [858, 75, 973, 92, 4, 32], [848, 90, 968, 107, 4, 33],                              // back, bunting
  [1078, 130, 1193, 165, 4, 35], [1060, 142, 1175, 185, 4, 37],                       // back right, yellow awning
  [1263, 280, 1318, 390, 3, 40, -1], [1228, 288, 1288, 400, 4, 42, -1], [1198, 295, 1253, 410, 4, 44, -1], // right, bunting
];

interface Fan { s: THREE.Sprite; base: THREE.Vector3; w: number; h: number; ph: number; delay: number; flip: number }
const fans: Fan[] = [];
let mood: { r: Reaction; at: number } | null = null;

/** Puts the crowd in `scene`. `place` turns a painting pixel into the world point drawn there and
 *  the world size of one painting pixel at that point. */
export function buildCrowd(scene: THREE.Scene, place: (col: number, row: number) => { at: THREE.Vector3; px: number }): void {
  // three's sprites drop the sign of their scale, so a mirrored one gets its picture read backwards
  const cut = (set: typeof SETS[number], tex: THREE.Texture, flip: boolean) => set.cells.map(([x, y, w, h]) => {
    const t = tex.clone();
    t.repeat.set((flip ? -w : w) / set.w, h / set.h); t.offset.set((flip ? x + w : x) / set.w, 1 - (y + h) / set.h);
    return { t, aspect: w / h, h };
  });
  const loaded = SETS.map(set => {
    const tex = new THREE.TextureLoader().load(set.url); // a data: URL, loaded as a plain image
    tex.colorSpace = THREE.SRGBColorSpace; return tex;
  });
  const sets = [cut(SETS[0], loaded[0], false), cut(SETS[1], loaded[1], false), cut(SETS[1], loaded[1], true)];
  let k = 0, seed = 7;
  const rnd = (): number => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  for (const [x0, y0, x1, y1, n, h, look = 0] of ROWS) for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n, kinds = sets[look > 0 ? 1 : look < 0 ? 2 : 0], m = kinds[k % kinds.length]; k += 3; // every third, so neighbours differ
    const { at, px } = place(x0 + (x1 - x0) * u, y0 + (y1 - y0) * u);
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: m.t, fog: false }));
    s.center.set(0.5, 0.02); // stands on its feet: it rocks and squashes from there
    const hh = h * (m.h / CELL_H) * px;
    s.position.copy(at); s.scale.set(hh * m.aspect, hh, 1);
    scene.add(s);
    fans.push({ s, base: at.clone(), w: hh * m.aspect, h: hh, ph: rnd() * 6.28, delay: rnd() * 0.25, flip: look < 0 ? -1 : 1 });
  }
}

/** Lights the crowd: 1 by day, less at night (Lucciole). */
export function crowdLight(k: number): void { for (const f of fans) f.s.material.color.setRGB(k, k, Math.min(1, k * 1.15)); }

/** The crowd reacts: every spectator in a moment, each a little after the others. */
export function cheer(r: Reaction, now: number): void { mood = { r, at: now }; }

const LENGTH: Record<Reaction, number> = { tensione: 3, risata: 1.6, ooh: 1.5, applausi: 2, boato: 3 };

/** Moves the crowd to time `t` (seconds): a gentle sway, or the reaction under way. */
export function syncCrowd(t: number): void {
  for (const f of fans) {
    const unit = f.h; // moves in proportion to their size, so far rows jump as much as near ones look
    let up = Math.abs(Math.sin(t * 2 + f.ph)) * 0.03 * unit, roll = Math.sin(t * 1.1 + f.ph) * 0.04, sx = 1, sy = 1, jx = 0;
    if (mood) {
      const s = t - mood.at - f.delay, len = LENGTH[mood.r];
      if (s >= 0 && s < len) {
        const k = Math.min(1, s / 0.12) * Math.min(1, (len - s) / 0.5); // swell in, fade out
        switch (mood.r) {
          case 'risata': roll = Math.sin(s * 20 + f.ph) * 0.28 * k; up += Math.abs(Math.sin(s * 10 + f.ph)) * 0.12 * unit * k; break;
          case 'ooh': sy = 1 + 0.14 * k; sx = 1 - 0.08 * k; roll = 0; break; // a long, drawn-out "ooooh"
          case 'applausi': up += Math.abs(Math.sin(s * 9 + f.ph)) * 0.3 * unit * k; sy = 1 + 0.05 * k; break;
          case 'boato': up += Math.abs(Math.sin(s * 10 + f.ph)) * 0.5 * unit * k; roll = Math.sin(s * 5 + f.ph) * 0.18 * k; break;
          case 'tensione': jx = Math.sin(s * 40 + f.ph) * 0.03 * unit * k; sy = 1 - 0.08 * k; sx = 1 + 0.04 * k; roll = 0; break;
        }
      }
    }
    f.s.position.set(f.base.x + jx, f.base.y + up, f.base.z);
    f.s.scale.set(f.w * sx, f.h * sy, 1);
    f.s.material.rotation = roll * f.flip;
  }
  if (mood && (t - mood.at > LENGTH[mood.r] + 0.5 || t < mood.at - 1)) mood = null; // over, or a new match restarted the clock
}
