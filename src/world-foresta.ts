// The Foresta's arena in 3D: the island becomes a disc of grass with a mossy rim, and each of its
// games brings its things: the falling cones and their shadows, the owl on its stump, the
// fireflies of a night round, the honey pot and the bees. src/world.ts builds it with its kit and
// calls the sync each frame.
import * as THREE from 'three';
import { tune } from './config';
import { coneSize, owlAt } from './game/foresta';
import { FOREST_BUILD } from './cast-foresta';
import type { State } from './game/types';

/** What the arena lends: its scene, its materials and textures, its lights, the island to hide. */
export interface Kit {
  scene: THREE.Scene;
  std(c: number, rough?: number, extra?: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial;
  spotTex(from: number, inner?: string): THREE.Texture;
  canvasTex(w: number, h: number, paint: (g: CanvasRenderingContext2D, w: number, h: number) => void): THREE.Texture;
  seaY: number;
  lights: { hemi: THREE.HemisphereLight; sun: THREE.DirectionalLight; fill: THREE.DirectionalLight };
  island: THREE.Object3D;
  waves: THREE.Object3D[];
  /** Darkens the painted surroundings (1 = day, less = night). */
  dim(k: number): void;
}

const FOREST_MODES = new Set(['pigne', 'unduetre', 'lucciole', 'miele']);

/** Builds the Foresta's arena (hidden) and returns its sync. */
export function buildForest(k: Kit): (st: State) => void {
  const R = tune.arenaRadius, set = new THREE.Group(); set.visible = false; k.scene.add(set);
  // the meadow: the island's shape, in grass with darker tufts, on a mossy earth rim
  const grassTex = k.canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#7fc65a'; g.fillRect(0, 0, w, h);
    for (let n = 0; n < 900; n++) { g.fillStyle = n % 3 ? 'rgba(70,140,50,.45)' : 'rgba(170,220,110,.5)'; g.fillRect((n * 97) % w, (n * 53 + (n >> 3) * 7) % h, 2, 5); }
  });
  grassTex.repeat.set(6, 6);
  const pts: THREE.Vector2[] = [new THREE.Vector2(0.001, 0)], rr = 0.42;
  for (let n = 0; n <= 10; n++) { const a = n / 10 * Math.PI / 2; pts.push(new THREE.Vector2(R + 0.05 - rr + Math.sin(a) * rr, -rr + Math.cos(a) * rr)); }
  pts.push(new THREE.Vector2(R + 0.12, -0.75), new THREE.Vector2(R + 0.2, -1.2), new THREE.Vector2(0.001, -1.2));
  const top = new THREE.Mesh(new THREE.CircleGeometry(R - 0.3, 64), k.std(0xffffff, 0.95, { map: grassTex }));
  top.rotation.x = -Math.PI / 2; top.position.y = 0.005; set.add(top);
  set.add(new THREE.Mesh(new THREE.LatheGeometry(pts.reverse(), 96), k.std(0x6aa84a, 0.95)));
  const earth = new THREE.Mesh(new THREE.TorusGeometry(R + 0.12, 0.2, 8, 96), k.std(0x7a5634, 0.95));
  earth.rotation.x = Math.PI / 2; earth.position.y = k.seaY + 0.12; set.add(earth);
  // round the rim: mushrooms, ferns and little stones, off the play
  const red = k.std(0xe0453a, 0.6), cream = k.std(0xfff1dc, 0.7), fern = k.std(0x4f9a3a, 0.8), stone = k.std(0x9a9a92, 0.9);
  for (let n = 0; n < 22; n++) {
    const a = n / 22 * Math.PI * 2 + 0.13, r = R - 0.45, x = Math.cos(a) * r, z = Math.sin(a) * r, g = new THREE.Group();
    g.position.set(x, 0, z); g.rotation.y = n * 1.7;
    if (n % 3 === 0) { // a mushroom
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.35, 8), cream); stem.position.y = 0.17; g.add(stem);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), red); cap.position.y = 0.32; g.add(cap);
    } else if (n % 3 === 1) { // a fern
      for (let f = 0; f < 4; f++) { const l = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.6, 4), fern); l.position.y = 0.25; l.rotation.set(0.6, f * Math.PI / 2, 0); g.add(l); }
    } else { const s = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), stone); s.scale.set(1.3, 0.6, 1); s.position.y = 0.05; g.add(s); }
    set.add(g);
  }

  // Pioggia di pigne: a shadow that darkens as its cone falls, the cone itself in the last moment
  const shadowMat = new THREE.MeshBasicMaterial({ color: 0x1d2a12, map: k.spotTex(0.6), transparent: true, opacity: 0.5, depthWrite: false });
  const coneGeo = new THREE.ConeGeometry(0.32, 0.7, 10), coneMat = k.std(0x8a5a32, 0.7);
  const conePool = Array.from({ length: 24 }, () => {
    const shadow = new THREE.Mesh(new THREE.CircleGeometry(1, 32), shadowMat.clone()); shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.03; shadow.renderOrder = 1;
    const cone = new THREE.Group();
    for (let s = 0; s < 4; s++) { const m = new THREE.Mesh(coneGeo, coneMat); m.scale.setScalar(1 - s * 0.18); m.position.y = s * 0.12; m.rotation.y = s * 0.7; cone.add(m); }
    cone.rotation.x = Math.PI; // falls point down
    set.add(shadow, cone); return { shadow, cone };
  });
  // Un, due, tre: the owl, big, on a stump at the back; it turns to look at the players
  const stump = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.05, 0.7, 16), k.std(0x7a5634, 0.9));
  const ring = new THREE.Mesh(new THREE.CircleGeometry(0.88, 24), k.std(0xd9b07a, 0.9)); ring.rotation.x = -Math.PI / 2;
  const owl = FOREST_BUILD.gufo(), owlG = new THREE.Group();
  owlG.add(stump); stump.position.y = 0.35; owlG.add(ring); ring.position.y = 0.71; owlG.add(owl.root); owl.root.position.y = 0.7; owl.root.scale.setScalar(2.2);
  const eyeGlow = new THREE.Mesh(new THREE.CircleGeometry(1.4, 24), new THREE.MeshBasicMaterial({ color: 0xff3b3b, map: k.spotTex(0.1), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  eyeGlow.position.set(0, 2.7, 1.1); owlG.add(eyeGlow);
  set.add(owlG);
  // Lucciole: glowing points with a soft halo
  const glow = new THREE.SpriteMaterial({ map: k.spotTex(0.05, 'rgba(255,250,170,1)'), color: 0xfff27a, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const flyPool = Array.from({ length: 40 }, () => { const s = new THREE.Sprite(glow); s.scale.setScalar(0.7); set.add(s); return s; });
  // Miele e api: a fat honey pot, and a cloud of bees
  const pot = new THREE.Group();
  { const jar = new THREE.Mesh(new THREE.SphereGeometry(0.36, 16, 12), k.std(0xe0a030, 0.35)); jar.scale.set(1, 0.9, 1); jar.position.y = 0.33; pot.add(jar);
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.12, 14), k.std(0xa0602a, 0.6)); lid.position.y = 0.66; pot.add(lid);
    const drip = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), k.std(0xffc23d, 0.2)); drip.scale.set(1, 1.6, 1); drip.position.set(0.22, 0.52, 0.18); pot.add(drip); }
  pot.scale.setScalar(1.35); set.add(pot);
  const bees = new THREE.Group(), bodyMat = k.std(0xffc81e, 0.5), stripe = k.std(0x2b1a12, 0.6), wing = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7 });
  const beeList = Array.from({ length: 9 }, () => {
    const b = new THREE.Group(), body = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), bodyMat); body.scale.set(1, 0.85, 1.35); b.add(body);
    const st2 = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.025, 4, 10), stripe); b.add(st2);
    for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.CircleGeometry(0.09, 8), wing); w.position.set(s * 0.08, 0.1, 0); w.rotation.x = -Math.PI / 2; b.add(w); }
    bees.add(b); return b;
  });
  set.add(bees);

  let night = 0, last = 0;
  return (st: State): void => {
    const dt = Math.min(0.5, Math.max(0, st.t - last)); last = st.t;
    const on = FOREST_MODES.has(st.mode) && st.phase !== 'hub' && st.phase !== 'studio' && st.phase !== 'title';
    set.visible = on; k.island.visible = !on; for (const w of k.waves) w.visible = !on;
    // the night of Lucciole comes on slowly, and goes again
    night += ((on && st.mode === 'lucciole' ? 1 : 0) - night) * (1 - Math.exp(-dt * 2.5));
    k.lights.hemi.intensity = 1.35 * (1 - night * 0.75); k.lights.sun.intensity = 1.55 * (1 - night * 0.9); k.lights.fill.intensity = 0.9 * (1 - night * 0.5);
    k.lights.hemi.color.setRGB(1 - night * 0.45, 1 - night * 0.3, 1);
    k.dim(1 - night * 0.72);
    if (!on) return;
    const t = st.t;
    // cones
    conePool.forEach((v, n) => {
      const c = st.mode === 'pigne' ? st.cones[n] : undefined;
      v.shadow.visible = v.cone.visible = !!c;
      if (!c) return;
      const u = Math.min(1, c.t / c.warn), size = coneSize(c);
      v.shadow.position.set(c.x, 0.03, c.z); v.shadow.scale.setScalar(size * (0.5 + 0.5 * u));
      (v.shadow.material as THREE.MeshBasicMaterial).opacity = 0.2 + 0.45 * u;
      const fall = Math.max(0, (c.t - (c.warn - 0.35)) / 0.35); // the last 0.35 s: the cone drops
      v.cone.visible = fall > 0; v.cone.position.set(c.x, 9 * (1 - fall * fall) + 0.35, c.z); v.cone.scale.setScalar(c.big ? 1.9 : 1.1);
    });
    // the owl: back turned (away), turning, then watching with red eyes
    owlG.visible = st.mode === 'unduetre';
    if (owlG.visible) {
      const o = st.owl, at = owlAt(); owlG.position.set(at.x + 0.3, 0, at.z); owlG.rotation.y = -Math.PI / 2; // facing the players, to its left
      const away = Math.PI, ry = o.look === 'away' ? away : o.look === 'turn' ? away * (o.t / tune.owlTurn) : Math.sin(t * 1.5) * 0.15;
      owl.root.rotation.y = ry; owl.rig?.({ t, dt: 1 / 60, phase: 0, run: 0, act: o.look === 'watch' ? 'shove' : 'walk' });
      (eyeGlow.material as THREE.MeshBasicMaterial).opacity = o.look === 'watch' ? 0.55 + Math.sin(t * 10) * 0.15 : 0;
    }
    // fireflies: they bob and twinkle; the just-spilled ones flicker
    flyPool.forEach((s, n) => {
      const f = st.mode === 'lucciole' ? st.flies[n] : undefined;
      s.visible = !!f; if (!f) return;
      s.position.set(f.x, 0.8 + Math.sin(t * 3 + f.ph * 3) * 0.25, f.z);
      s.scale.setScalar((0.55 + Math.sin(t * 7 + f.ph * 5) * 0.15) * (f.free > 0 ? 0.6 + Math.sin(t * 30) * 0.3 : 1));
    });
    // the honey: in the holder's arms, over their head, or on the grass; the bees round it
    pot.visible = bees.visible = st.mode === 'miele' && !!st.honey;
    if (pot.visible && st.honey && st.swarm) {
      const h = st.honey, holder = h.holder >= 0 ? st.players[h.holder] : null;
      if (holder) { pot.position.set(holder.x, 2.25 + Math.sin(t * 8) * 0.06, holder.z); pot.rotation.y = t * 2; }
      else { pot.position.set(h.x, 0, h.z); pot.rotation.y += 0.02; }
      const sw = st.swarm, buzz = sw.wait > 0 ? 1.4 : 0.8;
      bees.position.set(sw.x, 1.3, sw.z);
      beeList.forEach((b, n) => {
        const a = t * (4 + n * 0.7) + n * 2.1, r = buzz * (0.5 + (n % 3) * 0.25);
        b.position.set(Math.cos(a) * r, Math.sin(t * 9 + n) * 0.35, Math.sin(a * 1.3) * r); b.rotation.y = -a;
      });
    }
  };
}
