// The Foresta's inhabitants, built from simple shapes until their Hunyuan 3D models come
// (design/game-brief.md, Storia: each world has its own cast). Each faces +z, like the others.
import * as THREE from 'three';
import { BLACK, WHITE, add, armPose, ease, easeK, eyes, joint, lam, legSwing, sphere, type CharView, type Pose } from './cast';

/** Little arms and feet shared by the round ones: arms follow the pose, feet patter. */
function limbs(root: THREE.Group, skin: THREE.Material, foot: THREE.Material, armY: number, armX: number, hipX: number): (p: Pose) => void {
  const arms: THREE.Group[] = [], feet: THREE.Group[] = [];
  for (const sx of [1, -1]) {
    const sh = joint(root, sx * armX, armY, 0.05); arms.push(sh);
    add(sh, sphere(0.08, 8), skin, sx * 0.03, -0.15, 0, [0.85, 1.6, 0.85]);
    const hip = joint(root, sx * hipX, 0.12, 0.05); feet.push(hip);
    add(hip, sphere(0.12, 10), foot, 0, -0.08, 0.08, [1, 0.5, 1.4]);
  }
  return (p: Pose): void => {
    const k = easeK(p);
    arms.forEach((a, i) => { const [rx, rz] = armPose(p, i ? -1 : 1, true); ease(a, rx, rz, k); });
    feet.forEach((h, i) => ease(h, legSwing(p, i * Math.PI), 0, k));
  };
}
const nose = (root: THREE.Group, y: number, z: number, r: number): THREE.Mesh => add(root, sphere(r, 8), BLACK, 0, y, z);

/** The hedgehog: a round beige face and belly, a coat of brown spines on its back. */
function riccio(): CharView {
  const root = new THREE.Group(), skin = lam(0xe8c9a0), spines = lam(0x6b4a2e, 0.7);
  add(root, sphere(0.48, 18), skin, 0, 0.55, 0, [1, 0.95, 1]);
  for (let r = 0; r < 4; r++) for (let k = 0; k < 7; k++) { // the spines, row after row over the back
    const a = (k / 6 - 0.5) * 2.4, el = 0.2 + r * 0.32, d = 0.46;
    const x = Math.sin(a) * Math.cos(el) * d, y = 0.55 + Math.sin(el) * d, z = -Math.cos(a) * Math.cos(el) * d;
    const c = add(root, new THREE.ConeGeometry(0.09, 0.32, 6), spines, x, y, z);
    c.lookAt(x * 3, 0.55 + (y - 0.55) * 3, z * 3); c.rotateX(Math.PI / 2);
  }
  add(root, sphere(0.16, 12), skin, 0, 0.5, 0.42, [1, 0.8, 1.1]); // the snout
  nose(root, 0.53, 0.6, 0.06);
  eyes(root, 0.68, 0.4, 0.15, 0.075);
  for (const sx of [1, -1]) add(root, sphere(0.09, 8), skin, sx * 0.3, 0.92, 0.1, [1, 1, 0.5]); // ears
  const rig = limbs(root, skin, lam(0x9a6b44), 0.5, 0.45, 0.2);
  return { kind: 'riccio', root, skin, height: 1.25, rig };
}

/** The owl: a brown egg with a pale belly, huge eyes in orange rings, ear tufts, wings. */
function gufo(): CharView {
  const root = new THREE.Group(), skin = lam(0x9a6b44), belly = lam(0xf1dcbc), orange = lam(0xff9a2e);
  add(root, sphere(0.48, 18), skin, 0, 0.62, 0, [1, 1.2, 0.95]);
  add(root, sphere(0.36, 14), belly, 0, 0.5, 0.17, [1, 1.1, 0.7]);
  for (const sx of [1, -1]) {
    add(root, new THREE.CylinderGeometry(0.17, 0.17, 0.05, 18), orange, sx * 0.17, 0.9, 0.38).rotation.x = Math.PI / 2;
    const t = add(root, new THREE.ConeGeometry(0.09, 0.26, 8), skin, sx * 0.3, 1.25, -0.02); t.rotation.z = -sx * 0.35;
  }
  eyes(root, 0.9, 0.42, 0.17, 0.12);
  add(root, new THREE.ConeGeometry(0.06, 0.16, 8), orange, 0, 0.76, 0.48).rotation.x = Math.PI / 2 + 0.6;
  const wings: THREE.Group[] = [], feet: THREE.Group[] = [];
  for (const sx of [1, -1]) {
    const sh = joint(root, sx * 0.46, 0.8, -0.02); wings.push(sh);
    add(sh, sphere(0.22, 12), skin, sx * 0.04, -0.2, 0, [0.3, 0.9, 0.9]);
    const hip = joint(root, sx * 0.16, 0.1, 0.1); feet.push(hip);
    add(hip, sphere(0.1, 8), orange, 0, -0.05, 0.07, [1.1, 0.4, 1.3]);
  }
  const rig = (p: Pose): void => {
    const k = easeK(p);
    wings.forEach((w, i) => { const sx = i ? -1 : 1, [rx, rz] = armPose(p, sx, true, 1.2); ease(w, rx, p.act === 'walk' && p.run > 0.3 ? sx * (0.2 + 0.5 * Math.abs(Math.sin(p.t * 14))) : rz, k); });
    feet.forEach((h, i) => ease(h, legSwing(p, i * Math.PI), 0, k));
  };
  return { kind: 'gufo', root, skin, height: 1.45, rig };
}

/** A curled bushy tail behind, from blobs along a curve: it sways as the character runs. */
function bushyTail(root: THREE.Group, mat: THREE.Material, tip: THREE.Material | null, size: number): THREE.Group {
  const tail = joint(root, 0, 0.35, -0.42);
  for (let k = 0; k < 6; k++) {
    const u = k / 5, a = u * 2.2;
    add(tail, sphere(size * (0.75 + 0.35 * Math.sin(u * Math.PI)), 12), k === 5 && tip ? tip : mat, 0, Math.sin(a) * 0.65, -Math.sin(a * 0.6) * 0.35 - u * 0.1);
  }
  return tail;
}

/** The squirrel: orange, a cream belly, tall ears and a tail as big as itself. */
function scoiattolo(): CharView {
  const root = new THREE.Group(), skin = lam(0xe0782e), cream = lam(0xfff1dc);
  add(root, sphere(0.42, 18), skin, 0, 0.55, 0, [1, 1.1, 1]);
  add(root, sphere(0.28, 14), cream, 0, 0.48, 0.2, [1, 1.1, 0.7]);
  for (const sx of [1, -1]) { const e = add(root, new THREE.ConeGeometry(0.08, 0.22, 8), skin, sx * 0.2, 1.05, -0.02); e.rotation.z = -sx * 0.2; }
  add(root, sphere(0.13, 10), cream, 0, 0.66, 0.38, [1.1, 0.8, 1]);
  nose(root, 0.7, 0.5, 0.045);
  eyes(root, 0.8, 0.34, 0.14, 0.075);
  const tail = bushyTail(root, skin, null, 0.2);
  const move = limbs(root, skin, lam(0xb85a1e), 0.52, 0.4, 0.18);
  const rig = (p: Pose): void => { move(p); tail.rotation.x = Math.sin(p.t * 4 + p.phase) * 0.12 * (0.4 + p.run) + (p.act === 'win' ? Math.sin(p.t * 16) * 0.2 : 0); };
  return { kind: 'scoiattolo', root, skin, height: 1.4, rig };
}

/** The fox: orange with a white chest and muzzle, pointed black-tipped ears, a white-tipped tail. */
function volpe(): CharView {
  const root = new THREE.Group(), skin = lam(0xf07a2a), white = lam(0xfff6ea), black = lam(0x2b1a12);
  add(root, sphere(0.44, 18), skin, 0, 0.56, 0, [1, 1.05, 1]);
  add(root, sphere(0.27, 14), white, 0, 0.45, 0.22, [1, 1.1, 0.7]);
  const snout = add(root, new THREE.ConeGeometry(0.16, 0.34, 12), white, 0, 0.66, 0.5); snout.rotation.x = Math.PI / 2;
  nose(root, 0.66, 0.68, 0.05);
  for (const sx of [1, -1]) {
    const e = add(root, new THREE.ConeGeometry(0.13, 0.32, 8), skin, sx * 0.24, 1.05, -0.02); e.rotation.z = -sx * 0.3;
    const t = add(root, new THREE.ConeGeometry(0.06, 0.12, 8), black, sx * 0.3, 1.2, -0.02); t.rotation.z = -sx * 0.3;
  }
  eyes(root, 0.82, 0.34, 0.15, 0.07);
  const tail = bushyTail(root, skin, white, 0.17); tail.rotation.x = -0.6;
  const move = limbs(root, black, black, 0.52, 0.42, 0.18);
  const rig = (p: Pose): void => { move(p); tail.rotation.z = Math.sin(p.t * 5 + p.phase) * 0.25 * (0.3 + p.run); };
  return { kind: 'volpe', root, skin, height: 1.4, rig };
}

/** The frog: wide and green, eyes on top, a big smile, long back legs that kick as it hops. */
function rana(): CharView {
  const root = new THREE.Group(), skin = lam(0x6cc24a), belly = lam(0xd8f0a0);
  add(root, sphere(0.5, 18), skin, 0, 0.45, 0, [1.15, 0.8, 1]);
  add(root, sphere(0.34, 14), belly, 0, 0.36, 0.22, [1.2, 0.8, 0.7]);
  for (const sx of [1, -1]) add(root, sphere(0.16, 12), skin, sx * 0.22, 0.82, 0.18);
  eyes(root, 0.86, 0.3, 0.22, 0.1);
  const smile = add(root, new THREE.TorusGeometry(0.2, 0.025, 6, 18, Math.PI), BLACK, 0, 0.5, 0.47); smile.rotation.z = Math.PI;
  for (const sx of [1, -1]) add(root, sphere(0.06, 8), lam(0xff9aa8), sx * 0.3, 0.56, 0.42); // cheeks
  const arms: THREE.Group[] = [], legs: THREE.Group[] = [];
  for (const sx of [1, -1]) {
    const sh = joint(root, sx * 0.48, 0.45, 0.15); arms.push(sh);
    add(sh, sphere(0.08, 8), skin, sx * 0.03, -0.15, 0.03, [0.8, 1.6, 0.8]);
    const hip = joint(root, sx * 0.36, 0.18, -0.15); legs.push(hip);
    add(hip, sphere(0.14, 10), skin, sx * 0.05, -0.06, 0.12, [1, 0.6, 1.9]);
  }
  const rig = (p: Pose): void => {
    const k = easeK(p);
    arms.forEach((a, i) => { const [rx, rz] = armPose(p, i ? -1 : 1, true); ease(a, rx, rz, k); });
    legs.forEach(h => ease(h, p.act === 'jump' ? -0.8 : -Math.abs(Math.sin(p.phase)) * 0.7 * p.run, 0, k)); // both legs kick together
  };
  return { kind: 'rana', root, skin, height: 1.2, rig };
}

/** The snail: a soft yellow-green body, a big spiral shell on its back, eyes on stalks. */
function lumaca(): CharView {
  const root = new THREE.Group(), skin = lam(0xc8e07a), shell = lam(0xd9844a), stripe = lam(0xf2b36e);
  add(root, sphere(0.36, 16), skin, 0, 0.3, 0.12, [1, 0.75, 1.6]);
  add(root, sphere(0.25, 14), skin, 0, 0.62, 0.42);
  const sh = joint(root, 0, 0.72, -0.18);
  add(sh, sphere(0.48, 18), shell, 0, 0, 0, [0.7, 1, 1]);
  for (let k = 0; k < 3; k++) add(sh, new THREE.TorusGeometry(0.4 - k * 0.12, 0.04, 6, 24), stripe, 0.35 - k * 0.02, 0, 0).rotation.y = Math.PI / 2;
  const stalks: THREE.Group[] = [];
  for (const sx of [1, -1]) {
    const s = joint(root, sx * 0.1, 0.8, 0.45); stalks.push(s);
    add(s, new THREE.CylinderGeometry(0.03, 0.035, 0.3, 6), skin, 0, 0.15, 0);
    add(s, sphere(0.08, 10), WHITE, 0, 0.32, 0.02);
    add(s, sphere(0.04, 8), BLACK, 0, 0.33, 0.08);
  }
  const smile = add(root, new THREE.TorusGeometry(0.09, 0.02, 6, 14, Math.PI), BLACK, 0, 0.58, 0.66); smile.rotation.z = Math.PI;
  const rig = (p: Pose): void => {
    const k = easeK(p);
    stalks.forEach((s, i) => ease(s, Math.sin(p.t * 3 + i) * 0.15 + (p.act === 'stun' ? Math.sin(p.t * 22 + i) * 0.4 : 0), (i ? -1 : 1) * (0.15 + (p.act === 'win' ? 0.4 : 0)), k));
    sh.rotation.z = Math.sin(p.phase) * 0.08 * p.run + (p.act === 'win' ? Math.sin(p.t * 12) * 0.15 : 0); // the shell rocks
  };
  return { kind: 'lumaca', root, skin, height: 1.2, rig };
}

/** The builders, merged into the cast in src/cast.ts. */
export const FOREST_BUILD = { riccio, gufo, scoiattolo, volpe, rana, lumaca };
