// The Gorgo's studio in 3D, built after the Gemini key art (design/riferimento-studio-vuoto.jpg):
// a round stage of coloured wedges ringed with bulbs, a wooden bench behind it with six empty gold
// pedestals (one per world: the worlds' snow globes are placed on them), a pleated purple curtain
// with a scalloped valance and gathered side drapes, a marquee sign, a lighting truss with spots
// throwing soft beams, string lights, and the audience in silhouette.
// The look comes from light more than shape: glowing bulbs, beams, a pool of light on the
// curtain, a painted pleat texture, shiny gold (the world gives it a room to reflect).
// Everything is on its own layer, seen by its own camera, so the characters really stand on the
// stage and pass behind things.
import * as THREE from 'three';

/** The layer only the studio camera sees. */
export const STUDIO = 2;

/** Where things stand on the stage, in world units: its centre, radius and the floor's height. */
export const STAGE = { x: 0, z: 1.6, r: 6.6, y: 0.62 } as const;
/** The pedestals on the bench: their x positions, the bench's z and the pedestals' top y. */
export const PEDESTALS = { xs: [-7.5, -4.5, -1.5, 1.5, 4.5, 7.5], z: -4.0, top: 3.45 } as const;
/** The marquee sign's middle, for the logo drawn on it. */
export const SIGN = { x: 0, y: 7.4, z: -5.0 } as const;

const std = (c: number, rough = 0.6, extra: THREE.MeshStandardMaterialParameters = {}): THREE.MeshStandardMaterial =>
  new THREE.MeshStandardMaterial({ color: c, roughness: rough, metalness: 0, fog: false, ...extra });
const glow = (c: number): THREE.MeshBasicMaterial => new THREE.MeshBasicMaterial({ color: c, fog: false });

function canvasTex(w: number, h: number, paint: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
/** Velvet pleats, painted: each fold lit on one side and in shade on the other, darker at the
 *  top and bottom. `pleats` folds across the texture's width. */
function pleatTex(pleats: number, light: string, mid: string, dark: string): THREE.CanvasTexture {
  return canvasTex(1024, 512, g => {
    const w = 1024 / pleats;
    for (let i = 0; i < pleats; i++) {
      const gr = g.createLinearGradient(i * w, 0, (i + 1) * w, 0);
      gr.addColorStop(0, dark); gr.addColorStop(0.3, mid); gr.addColorStop(0.55, light); gr.addColorStop(0.75, mid); gr.addColorStop(1, dark);
      g.fillStyle = gr; g.fillRect(i * w, 0, w + 1, 512);
    }
    const v = g.createLinearGradient(0, 0, 0, 512);
    v.addColorStop(0, 'rgba(20,4,35,.55)'); v.addColorStop(0.25, 'rgba(20,4,35,0)'); v.addColorStop(0.8, 'rgba(20,4,35,0)'); v.addColorStop(1, 'rgba(20,4,35,.5)');
    g.fillStyle = v; g.fillRect(0, 0, 1024, 512);
  });
}
/** A soft round glow, white in the middle: for bulbs and lamp lenses. */
const glowTex = canvasTex(64, 64, g => {
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,236,190,.8)'); gr.addColorStop(1, 'rgba(255,200,120,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
});
/** A beam fading from its lamp downwards. */
const beamTex = canvasTex(8, 128, g => {
  const gr = g.createLinearGradient(0, 0, 0, 128);
  gr.addColorStop(0, 'rgba(255,240,210,0)'); gr.addColorStop(0.08, 'rgba(255,240,210,.55)'); gr.addColorStop(1, 'rgba(255,240,210,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 8, 128);
});

/** A cloth hanging in folds: a plane whose surface waves across its width. With `pinch`, a drape
 *  gathered by a tie: narrower around `pinchAt` (0 bottom, 1 top), swelling out below it. */
function folds(w: number, h: number, waves: number, depth: number, mat: THREE.Material, pinch = 0, pinchAt = 0.3): THREE.Mesh {
  const g = new THREE.PlaneGeometry(w, h, waves * 8, 24), p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), v = p.getY(i) / h + 0.5;
    const k = pinch ? 1 - pinch * Math.exp(-((v - pinchAt) ** 2) / 0.02) : 1;
    p.setX(i, x * k);
    p.setZ(i, Math.sin(x / w * waves * Math.PI * 2) * depth * (pinch ? 1.6 - k : 1));
  }
  g.computeVertexNormals();
  return new THREE.Mesh(g, mat);
}
/** Many small bulbs: solid cores plus soft glows around them. */
function bulbs(points: THREE.Vector3[], r: number, color: number, glowSize: number): THREE.Group {
  const grp = new THREE.Group();
  const m = new THREE.InstancedMesh(new THREE.SphereGeometry(r, 10, 8), glow(color), points.length), o = new THREE.Object3D();
  points.forEach((p, i) => { o.position.copy(p); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
  grp.add(m);
  const geo = new THREE.BufferGeometry().setFromPoints(points);
  grp.add(new THREE.Points(geo, new THREE.PointsMaterial({ map: glowTex, size: glowSize, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, color: 0xffe2a8 })));
  return grp;
}

/** Builds the studio into a group on the STUDIO layer, with its own lights. */
export function buildStudio(): THREE.Group {
  const g = new THREE.Group();
  const velvet = std(0xffffff, 0.85, { map: pleatTex(10, '#c46bde', '#8a3cb4', '#3c1660') });
  const drapeVelvet = std(0xffffff, 0.85, { map: pleatTex(5, '#b25ad0', '#7a2fa6', '#341250') });
  const wood = std(0xc07a40, 0.65), woodDark = std(0x8a5028, 0.7);
  const gold = std(0xf2c25a, 0.22, { metalness: 0.85 });
  const steel = std(0x5a5468, 0.45, { metalness: 0.5 });

  // a warm wooden stage floor
  const planks = canvasTex(256, 256, c => {
    c.fillStyle = '#9a5f33'; c.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#a8693a' : '#915a30'; c.fillRect(i * 32, 0, 31, 256); c.fillStyle = '#7d4724'; c.fillRect(i * 32 + 31, 0, 1, 256); }
  });
  planks.wrapS = planks.wrapT = THREE.RepeatWrapping; planks.repeat.set(12, 6);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(64, 40), std(0xffffff, 0.7, { map: planks })); floor.rotation.x = -Math.PI / 2; g.add(floor);

  // the back curtain, the scalloped valance and the gathered side drapes
  const back = folds(46, 16, 14, 0.5, velvet); back.position.set(0, 7.6, -6.4); g.add(back);
  const val = folds(40, 2.6, 18, 0.35, velvet); val.position.set(0, 13.4, -5.6); g.add(val);
  for (let k = -4; k <= 4; k++) { // swags hanging under the valance
    const sw = new THREE.Mesh(new THREE.SphereGeometry(2.4, 20, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), velvet);
    sw.scale.set(1, 0.42, 0.3); sw.position.set(k * 4.6, 12.3, -5.4); g.add(sw);
  }
  for (const s of [-1, 1]) {
    const drape = folds(7, 15.5, 4, 0.5, drapeVelvet, 0.42, 0.33); drape.position.set(s * 12.6, 7.0, -3.0); drape.rotation.y = -s * 0.25; g.add(drape);
    const tie = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.2, 8, 20), std(0x5b1f84, 0.7)); tie.position.set(s * 12.4, 4.2, -2.6); tie.rotation.set(Math.PI / 2, 0, 0); tie.scale.set(2.2, 1, 1); g.add(tie);
  }

  // the lighting truss across the top, with spots throwing soft beams onto the stage
  for (const y of [15.0, 14.2]) { const b = new THREE.Mesh(new THREE.BoxGeometry(34, 0.14, 0.14), steel); b.position.set(0, y, -4.6); g.add(b); }
  for (let x = -17; x <= 17; x += 0.8) { const d = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.1, 0.07), steel); d.position.set(x, 14.6, -4.6); d.rotation.z = Math.round(x / 0.8) % 2 ? 0.6 : -0.6; g.add(d); }
  const beamGeo = new THREE.ConeGeometry(1.9, 14, 24, 1, true); beamGeo.translate(0, -7, 0); // apex at the lamp
  const beamMat = new THREE.MeshBasicMaterial({ map: beamTex, transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
  for (const [x, aimX] of [[-11, -4.5], [-6, -1.5], [6, 1.5], [11, 4.5]]) {
    const lamp = new THREE.Group(); lamp.position.set(x, 13.5, -3.6);
    const aim = new THREE.Vector3(aimX, STAGE.y, STAGE.z).sub(lamp.position).normalize();
    lamp.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), aim);
    lamp.add(new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.7, 1.3, 18), std(0x2b2733, 0.4, { metalness: 0.4 })));
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.55, 18), glow(0xfff4d8)); lens.rotation.x = Math.PI / 2; lens.position.y = -0.66; lamp.add(lens);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); halo.scale.setScalar(3.2); halo.position.y = -0.8; lamp.add(halo);
    const beam = new THREE.Mesh(beamGeo, beamMat); beam.position.y = -0.6; lamp.add(beam);
    g.add(lamp);
  }
  // string lights in loops across the top, in front of the valance
  const pts: THREE.Vector3[] = [];
  for (const side of [-1, 1]) for (let i = 0; i <= 13; i++) {
    const t = i / 13, x = side * (3 + t * 13);
    pts.push(new THREE.Vector3(x, 12.4 - Math.sin(t * Math.PI * 3) ** 2 * 1.2, -4.2));
  }
  g.add(bulbs(pts, 0.2, 0xfff0c2, 1.6));

  // the marquee sign: a scalloped cream face in a pink frame, ringed with glowing bulbs
  const sh = new THREE.Shape(); const W2 = 3.9, H2 = 1.5, n = 6;
  const edge = (a: number, k: number): [number, number] => { const wob = 1 + 0.08 * Math.cos(a * n); return [Math.cos(a) * W2 * wob * k, Math.sin(a) * H2 * wob * k]; };
  for (let i = 0; i <= 72; i++) { const [x, y] = edge(i / 72 * Math.PI * 2, 1); if (i) sh.lineTo(x, y); else sh.moveTo(x, y); }
  const frame = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.4, bevelEnabled: true, bevelThickness: 0.16, bevelSize: 0.16, bevelSegments: 4 }), std(0xe8577f, 0.35));
  frame.scale.set(1.14, 1.3, 1); frame.position.set(SIGN.x, SIGN.y, SIGN.z - 0.4); g.add(frame);
  const face = new THREE.Mesh(new THREE.ShapeGeometry(sh, 36), glow(0xfff4dc)); face.position.set(SIGN.x, SIGN.y, SIGN.z + 0.18); g.add(face);
  const signPts: THREE.Vector3[] = [];
  for (let i = 0; i < 34; i++) { const [x, y] = edge(i / 34 * Math.PI * 2, 1.12); signPts.push(new THREE.Vector3(SIGN.x + x * 1.02, SIGN.y + y * 1.06, SIGN.z + 0.25)); }
  g.add(bulbs(signPts, 0.15, 0xfff6d8, 1.2));
  for (const x of [-1.8, 1.8]) { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 5, 6), steel); r.position.set(x, 11.5, SIGN.z - 0.4); g.add(r); }

  // the bench behind the stage and its six empty gold pedestals
  const bench = new THREE.Mesh(new THREE.BoxGeometry(21, 2.2, 2.2), wood); bench.position.set(0, 1.1, PEDESTALS.z); g.add(bench);
  const top = new THREE.Mesh(new THREE.BoxGeometry(21.6, 0.22, 2.6), woodDark); top.position.set(0, 2.3, PEDESTALS.z); g.add(top);
  for (let x = -10; x <= 10; x += 2) { const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.0, 0.04), woodDark); post.position.set(x, 1.05, PEDESTALS.z + 1.11); g.add(post); }
  const prof = [[0.001, 0], [0.9, 0], [0.92, 0.14], [0.8, 0.24], [0.56, 0.38], [0.5, 0.55], [0.53, 0.72], [0.7, 0.84], [0.86, 0.92], [0.88, 1.04], [0.001, 1.04]].map(([x, y]) => new THREE.Vector2(x, y));
  const pedGeo = new THREE.LatheGeometry(prof.reverse(), 32), capGeo = new THREE.CylinderGeometry(0.87, 0.87, 0.03, 32);
  for (const x of PEDESTALS.xs) {
    const p = new THREE.Mesh(pedGeo, gold); p.position.set(x, 2.41, PEDESTALS.z); g.add(p);
    const cap = new THREE.Mesh(capGeo, gold); cap.position.set(x, 2.41 + 1.04, PEDESTALS.z); g.add(cap);
  }

  // the round stage: a purple base, a pink rim of bulbs, twelve glossy coloured wedges
  const base = new THREE.Mesh(new THREE.CylinderGeometry(STAGE.r + 0.7, STAGE.r + 0.95, 0.3, 72), std(0x5b2b86, 0.5)); base.position.set(STAGE.x, 0.15, STAGE.z); g.add(base);
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(STAGE.r + 0.35, STAGE.r + 0.35, 0.36, 72), std(0xe8577f, 0.35)); rim.position.set(STAGE.x, STAGE.y - 0.19, STAGE.z); g.add(rim);
  const WEDGE = [0x2fa9b8, 0xe6a12e, 0x8b4fc4, 0xe08a2c];
  for (let k = 0; k < 12; k++) {
    const w = new THREE.Mesh(new THREE.CircleGeometry(STAGE.r, 10, k / 12 * Math.PI * 2, Math.PI * 2 / 12), std(WEDGE[k % 4], 0.45));
    w.rotation.x = -Math.PI / 2; w.position.set(STAGE.x, STAGE.y + 0.001, STAGE.z); g.add(w);
  }
  const hub = new THREE.Mesh(new THREE.CircleGeometry(0.95, 36), std(0xe8577f, 0.35)); hub.rotation.x = -Math.PI / 2; hub.position.set(STAGE.x, STAGE.y + 0.006, STAGE.z); g.add(hub);
  const rimPts: THREE.Vector3[] = [];
  for (let i = 0; i < 52; i++) { const a = i / 52 * Math.PI * 2; rimPts.push(new THREE.Vector3(STAGE.x + Math.cos(a) * (STAGE.r + 0.36), STAGE.y - 0.18, STAGE.z + Math.sin(a) * (STAGE.r + 0.36))); }
  g.add(bulbs(rimPts, 0.17, 0xfff3d0, 1.1));
  // floor spots round the stage, pointing in
  for (const a of [0.45, 1.2, 1.95, 2.7]) {
    const s = new THREE.Group(); s.position.set(STAGE.x + Math.cos(a) * (STAGE.r + 1.4), 0.35, STAGE.z + Math.sin(a) * (STAGE.r + 1.4));
    const can = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.38, 0.6, 14), std(0x2b2733, 0.4, { metalness: 0.4 })); can.rotation.x = Math.PI / 2; s.add(can);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); halo.scale.setScalar(1.4); halo.position.z = -0.35; s.add(halo);
    s.lookAt(STAGE.x, 0.4, STAGE.z); g.add(s);
  }

  // the audience in silhouette, a front row cheering
  const shade = new THREE.MeshBasicMaterial({ color: 0x1f0f33, fog: false });
  for (let i = 0; i < 18; i++) {
    const x = -15 + i * 1.75 + (i % 2) * 0.3, z = 9.6 + (i % 3) * 0.5, s = 0.95 + ((i * 7) % 5) * 0.07;
    if (Math.abs(x) < 6.2) continue; // the middle stays open, so the stage reads
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.66 * s, 0.7, 4, 10), shade); body.position.set(x, 0.9, z); g.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.5 * s, 12, 10), shade); head.position.set(x, 2.15 * s, z); g.add(head);
    if (i % 3 === 0) { const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 1.0, 4, 8), shade); arm.position.set(x + 0.6, 2.5, z); arm.rotation.z = -0.4; g.add(arm); }
  }

  // light: a warm key on the stage, a pool of light on the curtain behind the sign, soft fill
  const key = new THREE.SpotLight(0xffe9c8, 900, 50, 0.48, 0.7, 2); key.position.set(0, 18, 14); key.target.position.set(0, 0, 0.5); g.add(key, key.target);
  const pool = new THREE.SpotLight(0xff9be0, 420, 40, 0.55, 0.9, 2); pool.position.set(0, 2, 8); pool.target.position.set(0, 8.5, -6.4); g.add(pool, pool.target);
  g.add(new THREE.HemisphereLight(0xe8d4ff, 0x4a2370, 1.1));
  const side = new THREE.DirectionalLight(0xffe8d0, 1.0); side.position.set(-10, 8, 10); g.add(side);

  g.traverse(o => o.layers.set(STUDIO));
  return g;
}

/** The studio camera: in front of the stage, a little above, looking slightly down. */
export function makeStudioCamera(): THREE.PerspectiveCamera {
  const c = new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 120);
  c.position.set(0, 8.0, 21.5); c.lookAt(0, 5.4, 0);
  c.layers.set(STUDIO);
  return c;
}
